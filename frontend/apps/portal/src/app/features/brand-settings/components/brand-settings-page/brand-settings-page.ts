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
import { switchMap, tap } from 'rxjs';
import { StoreBannerItem } from '@pentacore/validators';
import { BrandSettingsApiService } from '../../services/brand-settings-api';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { getImageUrl } from '../../../../core/services/get-image-url';

import { TextareaModule } from 'primeng/textarea';
import {MessageService} from 'primeng/api';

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
    TextareaModule,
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
  companyName = signal<string>('PENTACORE');
  companyEmail = signal<string>('support@pentacore.ph');
  companyLocation = signal<string>('Mandaluyong City, Metro Manila, Philippines');
  companyPhone = signal<string>('092347523');
  companyViber = signal<string>('092347523');
  companyViberUrl = signal<string>('viber://chat?number=092347523');
  companyFacebook = signal<string>('PENTACORE');
  companyFacebookUrl = signal<string>('https://facebook.com/pentacore');
  companyTelegram = signal<string>('092347523');
  companyTelegramUrl = signal<string>('https://t.me/pentacore');
  storeDescription = signal<string>('');
  primaryColor = signal<string>('#0d47a1');
  logo = signal<BrandAssetRef | null>(null);
  favicon = signal<BrandAssetRef | null>(null);
  portalLogo = signal<BrandAssetRef | null>(null);
  portalFavicon = signal<BrandAssetRef | null>(null);
  loginBanner = signal<BrandAssetRef | null>(null);
  storeBanners = signal<StoreBannerItem[]>([]);

  ngOnInit(): void {
    this.titleService.setTitle(`Brand Settings | ${this.brandThemeService.companyName()}`);
    this.loadSettings();
  }

  loadSettings(): void {
    this.isLoading.set(true);
    this.brandApi.getSettings().subscribe({
      next: (config) => {
        if (config['company_name']) {
          this.companyName.set(config['company_name'] as string);
        }
        if (config['company_email']) {
          this.companyEmail.set(config['company_email'] as string);
        }
        if (config['company_location']) {
          this.companyLocation.set(config['company_location'] as string);
        }
        if (config['company_phone']) {
          this.companyPhone.set(config['company_phone'] as string);
        }
        if (config['company_viber']) {
          this.companyViber.set(config['company_viber'] as string);
        }
        if (config['company_viber_url']) {
          this.companyViberUrl.set(config['company_viber_url'] as string);
        }
        if (config['company_facebook']) {
          this.companyFacebook.set(config['company_facebook'] as string);
        }
        if (config['company_facebook_url']) {
          this.companyFacebookUrl.set(config['company_facebook_url'] as string);
        }
        if (config['company_telegram']) {
          this.companyTelegram.set(config['company_telegram'] as string);
        }
        if (config['company_telegram_url']) {
          this.companyTelegramUrl.set(config['company_telegram_url'] as string);
        }
        if (config['store_description']) {
          this.storeDescription.set(config['store_description'] as string);
        }
        if (config['primary_color']) {
          this.primaryColor.set(config['primary_color'] as string);
        }
        if (config['store_logo'] || config['logo']) {
          this.logo.set(this.parseValue(config['store_logo'] || config['logo']) as BrandAssetRef | null);
        }
        if (config['store_favicon'] || config['favicon']) {
          this.favicon.set(this.parseValue(config['store_favicon'] || config['favicon']) as BrandAssetRef | null);
        }
        if (config['portal_logo']) {
          this.portalLogo.set(this.parseValue(config['portal_logo']) as BrandAssetRef | null);
        }
        if (config['portal_favicon']) {
          this.portalFavicon.set(this.parseValue(config['portal_favicon']) as BrandAssetRef | null);
        }
        if (config['login_banner']) {
          this.loginBanner.set(this.parseValue(config['login_banner']) as BrandAssetRef | null);
        }
        if (config['store_banners']) {
          const banners = this.parseValue(config['store_banners']);
          if (Array.isArray(banners)) {
            this.storeBanners.set(banners as StoreBannerItem[]);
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

  private parseValue(val: unknown): unknown {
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
  uploadSingleAsset(event: Event, key: 'logo' | 'favicon' | 'portal_logo' | 'portal_favicon' | 'login_banner'): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const file = input.files[0];
    input.value = ''; // Reset input element
    this.uploadingKey.set(key);

    const upload$ =
      key === 'favicon'
        ? this.brandApi.uploadFavicon(file, 'store').pipe(
            tap((res) => {
              const asset: BrandAssetRef = {
                fileId: res.fileId || res.png32?.fileId,
                url: res.url,
              };
              this.favicon.set(asset);
            }),
            switchMap(() => this.brandThemeService.loadBrandSettings())
          )
        : key === 'portal_favicon'
          ? this.brandApi.uploadFavicon(file, 'portal').pipe(
              tap((res) => {
                const asset: BrandAssetRef = {
                  fileId: res.fileId || res.png32?.fileId,
                  url: res.url,
                };
                this.portalFavicon.set(asset);
              }),
              switchMap(() => this.brandThemeService.loadBrandSettings())
            )
          : this.brandApi.uploadAsset(file).pipe(
              switchMap((res) => {
                const asset: BrandAssetRef = { fileId: res.id, url: res.url };
                if (key === 'logo') this.logo.set(asset);
                if (key === 'portal_logo') this.portalLogo.set(asset);
                if (key === 'login_banner') this.loginBanner.set(asset);

                return this.brandApi.updateSetting(key, asset);
              }),
              switchMap(() => this.brandThemeService.loadBrandSettings())
            );

    upload$.subscribe({
      next: () => {
        this.uploadingKey.set(null);
        this.messageService.add({
          severity: 'success',
          summary: 'Updated',
          detail:
            key === 'favicon' || key === 'portal_favicon'
              ? `${key === 'favicon' ? 'Store' : 'Portal'} favicon suite generated and updated successfully`
              : `${key.replace('_', ' ')} updated successfully`,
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

  updatePrimaryColor(color: string): void {
    if (!color) return;
    const hexColor = color.startsWith('#') ? color : `#${color}`;
    this.primaryColor.set(hexColor);
  }

  savePrimaryColor(): void {
    this.saveSetting('primary_color', this.primaryColor());
  }

  saveCompanyName(): void {
    if (!this.companyName().trim()) return;
    this.saveSetting('company_name', this.companyName().trim());
  }

  saveCompanyEmail(): void {
    if (!this.companyEmail().trim()) return;
    this.saveSetting('company_email', this.companyEmail().trim());
  }

  saveCompanyLocation(): void {
    if (!this.companyLocation().trim()) return;
    this.saveSetting('company_location', this.companyLocation().trim());
  }

  saveCompanyPhone(): void {
    if (!this.companyPhone().trim()) return;
    this.saveSetting('company_phone', this.companyPhone().trim());
  }

  saveCompanyViber(): void {
    if (!this.companyViber().trim()) return;
    this.saveSetting('company_viber', this.companyViber().trim());
  }

  saveCompanyViberUrl(): void {
    if (!this.companyViberUrl().trim()) return;
    this.saveSetting('company_viber_url', this.companyViberUrl().trim());
  }

  saveCompanyFacebook(): void {
    if (!this.companyFacebook().trim()) return;
    this.saveSetting('company_facebook', this.companyFacebook().trim());
  }

  saveCompanyFacebookUrl(): void {
    if (!this.companyFacebookUrl().trim()) return;
    this.saveSetting('company_facebook_url', this.companyFacebookUrl().trim());
  }

  saveCompanyTelegram(): void {
    if (!this.companyTelegram().trim()) return;
    this.saveSetting('company_telegram', this.companyTelegram().trim());
  }

  saveCompanyTelegramUrl(): void {
    if (!this.companyTelegramUrl().trim()) return;
    this.saveSetting('company_telegram_url', this.companyTelegramUrl().trim());
  }

  saveStoreDescription(): void {
    if (!this.storeDescription().trim()) return;
    this.saveSetting('store_description', this.storeDescription().trim());
  }

  removeBanner(index: number): void {
    const updated = this.storeBanners().filter((_, i) => i !== index);
    this.storeBanners.set(updated);
    this.saveSetting('store_banners', updated);
  }

  saveSetting(key: string, value: unknown): void {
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
}
