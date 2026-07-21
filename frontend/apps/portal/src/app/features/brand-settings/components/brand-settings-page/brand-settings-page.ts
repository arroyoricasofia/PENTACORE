import { Component, OnInit, inject, signal, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ColorPickerModule } from 'primeng/colorpicker';
import { TableModule } from 'primeng/table';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { forkJoin, Observable, of, switchMap } from 'rxjs';
import { StoreBannerItem } from '@pentacore/validators';
import { BrandSettingsApiService } from '../../services/brand-settings-api';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { getImageUrl } from '../../../../core/services/get-image-url';

export interface BrandAssetRef {
  fileId?: string;
  url: string;
}

@Component({
  selector: 'app-brand-settings-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    ColorPickerModule,
    TableModule,
    ProgressSpinnerModule,
    SkeletonModule,
    ToastModule,
    MessageModule,
    DialogModule,
  ],
  providers: [MessageService],
  templateUrl: './brand-settings-page.html',
  styleUrl: './brand-settings-page.scss',
})
export class BrandSettingsPage implements OnInit {
  private titleService = inject(Title);
  private brandApi = inject(BrandSettingsApiService);
  private brandThemeService = inject(BrandThemeService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);

  protected getImageUrl = getImageUrl;

  // State Signals
  isLoading = signal<boolean>(false);
  isSaving = signal<boolean>(false);
  uploadingKey = signal<string | null>(null);

  // Settings Signals
  primaryColor = signal<string>('#3b82f6');
  logo = signal<BrandAssetRef | null>(null);
  favicon = signal<BrandAssetRef | null>(null);
  loginBanner = signal<BrandAssetRef | null>(null);
  storeBanners = signal<StoreBannerItem[]>([]);

  ngOnInit(): void {
    this.titleService.setTitle('Brand Settings | Pentacore');
    this.loadSettings();
  }

  loadSettings(): void {
    this.isLoading.set(true);
    this.brandApi.getSettings().subscribe({
      next: (config) => {
        if (config['primary_color']) {
          this.primaryColor.set(config['primary_color']);
        }
        if (config['logo']) {
          this.logo.set(this.parseValue(config['logo']));
        }
        if (config['favicon']) {
          this.favicon.set(this.parseValue(config['favicon']));
        }
        if (config['login_banner']) {
          this.loginBanner.set(this.parseValue(config['login_banner']));
        }
        if (config['store_banners']) {
          const banners = this.parseValue(config['store_banners']);
          if (Array.isArray(banners)) {
            this.storeBanners.set(banners);
          }
        }
        this.isLoading.set(false);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load brand settings', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load brand settings',
        });
        this.isLoading.set(false);
        this.cdr.detectChanges();
      },
    });
  }

  private parseValue(val: any): any {
    if (typeof val === 'string') {
      try {
        return JSON.parse(val);
      } catch {
        return val;
      }
    }
    return val;
  }

  // Chained Upload & Save Handlers
  uploadSingleAsset(event: Event, key: 'logo' | 'favicon' | 'login_banner'): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const file = input.files[0];
    input.value = ''; // Reset input element
    this.uploadingKey.set(key);

    this.brandApi
      .uploadAsset(file)
      .pipe(
        switchMap((res) => {
          // apiResponseInterceptor already unwrapped { data: ... }, so res is the file directly
          const asset: BrandAssetRef = { fileId: res.id, url: res.url };
          if (key === 'logo') this.logo.set(asset);
          if (key === 'favicon') this.favicon.set(asset);
          if (key === 'login_banner') this.loginBanner.set(asset);

          return this.brandApi.updateSetting(key, asset);
        }),
        switchMap(() => this.brandThemeService.loadBrandSettings())
      )
      .subscribe({
        next: () => {
          this.uploadingKey.set(null);
          this.messageService.add({
            severity: 'success',
            summary: 'Updated',
            detail: `${key.replace('_', ' ')} updated successfully`,
            life: 2500,
          });
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error(`Upload error for ${key}:`, err);
          this.uploadingKey.set(null);
          this.messageService.add({
            severity: 'error',
            summary: 'Upload Error',
            detail: err.error?.message || `Failed to upload ${key}`,
          });
          this.cdr.detectChanges();
        },
      });
  }

  uploadBanner(event: Event): void {
    if (this.storeBanners().length >= 8) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Limit Reached',
        detail: 'Maximum of 8 store banners allowed.',
      });
      return;
    }

    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const file = input.files[0];
    input.value = ''; // Reset input element
    this.uploadingKey.set('store_banners');

    this.brandApi
      .uploadAsset(file)
      .pipe(
        switchMap((res) => {
          // apiResponseInterceptor already unwrapped { data: ... }, so res is the file directly
          const newBanner: StoreBannerItem = {
            id: 'banner_' + Date.now(),
            fileId: res.id,
            url: res.url,
            title: res.originalFilename || 'Banner Title',
            subtitle: '',
            link: '',
            sortOrder: this.storeBanners().length,
          };

          const updated = [...this.storeBanners(), newBanner];
          this.storeBanners.set(updated);
          return this.brandApi.updateSetting('store_banners', updated);
        }),
        switchMap(() => this.brandThemeService.loadBrandSettings())
      )
      .subscribe({
        next: () => {
          this.uploadingKey.set(null);
          this.messageService.add({
            severity: 'success',
            summary: 'Updated',
            detail: 'Store banner added successfully',
            life: 2500,
          });
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Failed to upload store banner:', err);
          this.uploadingKey.set(null);
          this.messageService.add({
            severity: 'error',
            summary: 'Upload Error',
            detail: err.error?.message || 'Failed to upload banner image',
          });
          this.cdr.detectChanges();
        },
      });
  }

  removeBanner(index: number): void {
    const updated = this.storeBanners().filter((_, i) => i !== index);
    this.storeBanners.set(updated);
    this.saveSetting('store_banners', updated);
  }

  saveSetting(key: string, value: any): void {
    this.isSaving.set(true);
    this.brandApi
      .updateSetting(key, value)
      .pipe(switchMap(() => this.brandThemeService.loadBrandSettings()))
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Saved',
            detail: 'Setting saved successfully',
            life: 2500,
          });
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error(`Failed to save setting ${key}:`, err);
          this.isSaving.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Save Error',
            detail: err.error?.message || 'Failed to update brand setting',
          });
          this.cdr.detectChanges();
        },
      });
  }

  saveAllSettings(): void {
    this.isSaving.set(true);
    const requests = [
      this.brandApi.updateSetting('primary_color', this.primaryColor()),
      this.logo() ? this.brandApi.updateSetting('logo', this.logo()) : null,
      this.favicon() ? this.brandApi.updateSetting('favicon', this.favicon()) : null,
      this.loginBanner() ? this.brandApi.updateSetting('login_banner', this.loginBanner()) : null,
      this.brandApi.updateSetting('store_banners', this.storeBanners()),
    ].filter(Boolean) as Observable<any>[];

    forkJoin(requests)
      .pipe(switchMap(() => this.brandThemeService.loadBrandSettings()))
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Saved All',
            detail: 'All brand settings saved successfully',
            life: 2500,
          });
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Failed to save all settings:', err);
          this.isSaving.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Save Error',
            detail: err.error?.message || 'Failed to save brand settings',
          });
          this.cdr.detectChanges();
        },
      });
  }
}
