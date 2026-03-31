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
  providers: [ConfirmationService],
  templateUrl: './point-earnings-config-page.html',
  styleUrl: './point-earnings-config-page.scss',
})
export class PointEarningsConfigPage implements OnInit {
  private titleService = inject(Title);

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private route = inject(ActivatedRoute);

  form!: FormGroup;
  formSubmitted = false;
  mode: 'create' | 'view' = 'create';

  categoryOptions = [
    { label: 'Marine Laminated Plywood', value: 'marine' },
    { label: 'Hardware', value: 'hardware' },
    { label: 'Paint', value: 'paint' },
  ];

  ngOnInit(): void {
    this.titleService.setTitle('Point Earnings Config | Pentacore');
    this.mode = (this.route.snapshot.queryParamMap.get('mode') as 'create' | 'view') ?? 'create';

    this.form = this.fb.group({
      category: [null, Validators.required],
      baseAmountNeeded: [null, [Validators.required, Validators.min(1)]],
      basePointsGiven: [null, [Validators.required, Validators.min(1)]],
      incrementalEveryAdditional: [null, [Validators.required, Validators.min(1)]],
      incrementalPointsGiven: [null, [Validators.required, Validators.min(1)]],
    });

    if (this.mode === 'view') {
      this.form.disable();

      const _category = this.route.snapshot.queryParamMap.get('category');
      this.form.patchValue({
        category: 'marine',
        baseAmountNeeded: 4000,
        basePointsGiven: 100,
        incrementalEveryAdditional: 150,
        incrementalPointsGiven: 10,
      });
    }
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
    console.log('Saved:', this.form.value);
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
