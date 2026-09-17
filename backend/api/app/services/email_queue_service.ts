import EmailJob, { type EmailJobType } from '#models/email_job'
import mail from '@adonisjs/mail/services/main'
import env from '#start/env'
import { DateTime } from 'luxon'
import { randomUUID } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'

const BATCH_SIZE = 10
const GHOST_TIMEOUT_MINUTES = 5

type EmailParams = { subject: string; html: string }

type PayloadMap = {
  password_reset: { resetUrl: string; firstName: string }
  email_verification: { verifyUrl: string; firstName: string; isEmployee?: boolean }
  order_ready_for_pickup: {
    firstName: string
    trackingId: string
    warehouseName?: string
    actionUrl: string
  }
}

// ─── Handler map ──────────────────────────────────────────────────────────────
// Each entry takes the stored JSON payload and returns { subject, html }.
// Single place to change email copy — no switch statements scattered around.

const handlers: { [K in EmailJobType]: (payload: PayloadMap[K]) => EmailParams } = {
  password_reset: (p) => ({
    subject: 'Reset your password',
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2>Reset your password</h2>
        <p>Hi ${p.firstName},</p>
        <p>Click the button below to reset your password. This link expires in 1 hour.</p>
        <a href="${p.resetUrl}"
           style="display:inline-block;padding:12px 28px;background:#2563eb;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;">
          Reset Password
        </a>
        <p style="margin-top:1.5rem;color:#6b7280;font-size:0.85rem;">
          If you didn't request this, you can safely ignore this email.
        </p>
      </div>`,
  }),

  email_verification: (p) => ({
    subject: p.isEmployee ? 'Verify your Pentacore Employee Account' : 'Verify your email address',
    html: p.isEmployee
      ? `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#1e293b;line-height:1.5">
        <div style="text-align:center;padding:16px 0">
          <h2 style="color:#0f172a;margin-bottom:8px">Welcome to Pentacore Staff Portal</h2>
          <p style="color:#475569;font-size:0.95rem">Employee Account Verification</p>
        </div>
        <p>Hi ${p.firstName},</p>
        <p>An employee account has been created for you on the Pentacore Employee Portal. Please verify your email address to activate your account and access your staff dashboard.</p>
        <div style="text-align:center;margin:28px 0">
          <a href="${p.verifyUrl}"
             style="display:inline-block;padding:12px 32px;background:#2563eb;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;font-size:1rem;">
            Verify Employee Account
          </a>
        </div>
        <p style="color:#64748b;font-size:0.85rem">
          This verification link expires in 24 hours. Once verified, you can sign in directly to the Employee Portal.
        </p>
        <p style="margin-top:1.5rem;color:#94a3b8;font-size:0.8rem;border-top:1px solid #e2e8f0;padding-top:12px">
          If you did not expect this invitation or believe this is an error, please contact your system administrator.
        </p>
      </div>`
      : `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2>Verify your email</h2>
        <p>Hi ${p.firstName},</p>
        <p>Click the button below to verify your email address. This link expires in 24 hours.</p>
        <a href="${p.verifyUrl}"
           style="display:inline-block;padding:12px 28px;background:#2563eb;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;">
          Verify Email
        </a>
        <p style="margin-top:1.5rem;color:#6b7280;font-size:0.85rem;">
          If you didn't request this, you can safely ignore this email.
        </p>
      </div>`,
  }),

  order_ready_for_pickup: (p) => ({
    subject: `Your order ${p.trackingId} is ready for pickup!`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#1e293b;line-height:1.5">
        <h2 style="color:#0f172a;margin-bottom:12px">Order Ready for Pickup</h2>
        <p>Hi ${p.firstName},</p>
        <p>Great news! Stock has been allocated and your order <strong>${p.trackingId}</strong> is now ready for pickup${p.warehouseName ? ` at <strong>${p.warehouseName}</strong>` : ''}.</p>
        <div style="margin:24px 0">
          <a href="${p.actionUrl}"
             style="display:inline-block;padding:12px 28px;background:#2563eb;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;">
            View Order Details
          </a>
        </div>
        <p style="color:#6b7280;font-size:0.875rem">
          Please present your Order ID when picking up your items.
        </p>
      </div>`,
  }),
}

// ─────────────────────────────────────────────────────────────────────────────

export class EmailQueueService {
  /**
   * Enqueue an email job. Returns immediately — the actual send happens
   * asynchronously via the scheduler task. Safe to call within a DB transaction
   * (the job row commits atomically with the calling operation).
   */
  async enqueue<K extends EmailJobType>(params: {
    type: K
    recipient: string
    payload: PayloadMap[K]
    priority?: number
    idempotencyKey?: string
  }): Promise<EmailJob> {
    const job = await EmailJob.create({
      idempotencyKey: params.idempotencyKey ?? randomUUID(),
      type: params.type,
      recipient: params.recipient,
      payload: params.payload as Record<string, any>,
      priority: params.priority ?? 5,
      status: 'pending',
      nextAttemptAt: DateTime.now(),
    })

    // Trigger immediate background processing without awaiting to keep HTTP response instant
    this.processQueue().catch((err) => {
      logger.error({ err }, 'EmailQueueService: failed immediate background processing trigger')
    })

    return job
  }

  /**
   * Called by ProcessEmailQueueTask every minute.
   * Claims a batch of due pending jobs using FOR UPDATE SKIP LOCKED
   * to be safe under concurrent scheduler runs, then processes each one.
   */
  async processQueue(): Promise<void> {
    await this.recoverGhostJobs()

    const trx = await db.transaction()
    let jobs: EmailJob[] = []

    try {
      jobs = await EmailJob.query({ client: trx })
        .where('status', 'pending')
        .where('next_attempt_at', '<=', DateTime.now().toSQL()!)
        .orderBy('priority', 'asc')
        .orderBy('created_at', 'asc')
        .limit(BATCH_SIZE)
        .forUpdate()
        .skipLocked()

      for (const job of jobs) {
        job.status = 'processing'
        job.processingStartedAt = DateTime.now()
        await job.useTransaction(trx).save()
      }

      await trx.commit()
    } catch (err) {
      await trx.rollback()
      logger.error({ err }, 'EmailQueueService: failed to claim job batch')
      return
    }

    if (jobs.length === 0) return

    logger.info({ count: jobs.length }, 'EmailQueueService: processing batch')

    // Process outside the lock — slow Resend API calls don't hold row locks
    for (const job of jobs) {
      await this.processJob(job)
    }
  }

  private async processJob(job: EmailJob): Promise<void> {
    try {
      const handler = handlers[job.type]
      if (!handler) {
        throw new Error(`No handler registered for email type "${job.type}"`)
      }

      const { subject, html } = handler(job.payload as any)

      await mail.send((message) => {
        message.to(job.recipient).from(env.get('MAIL_FROM_ADDRESS')).subject(subject).html(html)
      })

      job.status = 'sent'
      job.sentAt = DateTime.now()
      logger.info(
        { jobId: job.id, type: job.type, recipient: job.recipient },
        'EmailQueueService: sent'
      )
    } catch (err: any) {
      job.attempts += 1
      job.lastError = err?.message ?? String(err)

      if (job.attempts >= job.maxAttempts) {
        job.status = 'failed'
        logger.error(
          { jobId: job.id, type: job.type, attempts: job.attempts, lastError: job.lastError },
          'EmailQueueService: job permanently failed (dead letter) — check email_jobs table'
        )
      } else {
        job.status = 'pending'
        // Exponential backoff: 10s → 20s → 40s → 80s → 160s
        const backoffSeconds = 2 ** job.attempts * 5
        job.nextAttemptAt = DateTime.now().plus({ seconds: backoffSeconds })
        logger.warn(
          { jobId: job.id, type: job.type, attempt: job.attempts, backoffSeconds },
          'EmailQueueService: send failed, scheduling retry'
        )
      }
    }

    await job.save()
  }

  /**
   * Recover jobs that are stuck in 'processing' after a server crash or restart.
   * Any job still marked 'processing' after GHOST_TIMEOUT_MINUTES is reset to
   * 'pending' so it will be retried on the next scheduler tick.
   */
  private async recoverGhostJobs(): Promise<void> {
    const cutoff = DateTime.now().minus({ minutes: GHOST_TIMEOUT_MINUTES }).toSQL()!

    const affected = await EmailJob.query()
      .where('status', 'processing')
      .where('processing_started_at', '<', cutoff)
      .update({
        status: 'pending',
        processing_started_at: null,
        next_attempt_at: DateTime.now().toSQL()!,
      })

    const recovered = Array.isArray(affected) ? affected[0] : affected

    if (recovered > 0) {
      logger.warn(
        { count: recovered },
        'EmailQueueService: recovered ghost jobs after server restart'
      )
    }
  }
}
