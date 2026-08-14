import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputNumberModule } from 'primeng/inputnumber';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { PointsSettingsApiService } from '../../../services/points-settings-api';
import { PromotionStatus, PermissionAction } from '@pentacore/models';
import { CreatePointSettingRequest } from '@pentacore/validators';
import { AuthService } from '../../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-point-earnings-config-page',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    SelectModule,
    InputNumberModule,
    ConfirmDialogModule,
  ],
  providers: [],
  templateUrl: './point-earnings-config-page.html',
  styleUrl: './point-earnings-config-page.scss',
})
export class PointEarningsConfigPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private route = inject(ActivatedRoute);
  private pointSettingsApi = inject(PointsSettingsApiService);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  form!: FormGroup;
  formSubmitted = false;
  mode: 'create' | 'edit' | 'view' = 'create';
  settingId: number | null = null;

  categoryOptions = [
    { label: 'Marine Laminated Plywood', value: 'Marine Laminated Plywood' },
    { label: 'Hardware', value: 'Hardware' },
    { label: 'Paint', value: 'Paint' },
  ];

  ngOnInit(): void {
    this.titleService.setTitle(`Point Earnings Config | ${this.brandThemeService.companyName()}`);
    this.mode =
      (this.route.snapshot.queryParamMap.get('mode') as 'create' | 'edit' | 'view') ?? 'create';
    const id = this.route.snapshot.queryParamMap.get('id');
    this.settingId = id ? parseInt(id, 10) : null;

    this.form = this.fb.group({
      category: [null, Validators.required],
      baseAmountNeeded: [null, [Validators.required, Validators.min(0.01)]],
      basePointsGiven: [null, [Validators.required, Validators.min(0)]],
      incrementalEveryAdditional: [null, [Validators.required, Validators.min(0.01)]],
      incrementalPointsGiven: [null, [Validators.required, Validators.min(0)]],
    });

    if (this.settingId && (this.mode === 'edit' || this.mode === 'view')) {
      this.loadSetting(this.settingId);
    }

    if (this.mode === 'view') {
      this.form.disable();
    }
  }

  loadSetting(id: number): void {
    this.pointSettingsApi.get(id).subscribe(setting => {
      this.form.patchValue({
        category: setting.category,
        baseAmountNeeded: parseFloat(setting.baseRuleAmount),
        basePointsGiven: setting.baseRulePoints,
        incrementalEveryAdditional: parseFloat(setting.incrementalRuleAmount),
        incrementalPointsGiven: setting.incrementalRulePoints,
      });
    });
  }

  isInvalid(field: string): boolean {
    const c = this.form.get(field);
    return !!(c && c.invalid && this.formSubmitted);
  }

  getError(field: string): string {
    const c = this.form.get(field);
    if (!c || !c.errors || !this.formSubmitted) return '';
    if (c.errors['required']) return 'This field is required.';
    if (c.errors['min']) return 'Must be greater than 0.';
    return '';
  }

  onSave(): void {
    this.formSubmitted = true;
    if (this.form.invalid) return;

    const raw = this.form.value;
    const dto: CreatePointSettingRequest = {
      category: raw.category,
      baseRuleAmount: raw.baseAmountNeeded,
      baseRulePoints: raw.basePointsGiven,
      incrementalRuleAmount: raw.incrementalEveryAdditional,
      incrementalRulePoints: raw.incrementalPointsGiven,
      status: PromotionStatus.ACTIVE,
    };

    if (this.mode === 'edit' && this.settingId) {
      this.pointSettingsApi.update(this.settingId, dto).subscribe(() => {
        this.router.navigate(['/promotions/points-settings']);
      });
    } else {
      this.pointSettingsApi.create(dto).subscribe(() => {
        this.router.navigate(['/promotions/points-settings']);
      });
    }
  }

  onCancel(): void {
    if (this.form.dirty) {
      this.confirmationService.confirm({
        message: 'You have unsaved changes. Are you sure you want to cancel?',
        header: 'Discard Changes',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Yes, Discard',
        rejectLabel: 'Keep Editing',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
        accept: () => this.router.navigate(['/promotions/points-settings']),
      });
    } else {
      this.router.navigate(['/promotions/points-settings']);
    }
  }

  goBack(): void {
    this.onCancel();
  }
}
