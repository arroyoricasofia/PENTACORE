import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';

@Component({
  selector: 'app-system-settings-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './system-settings-page.html',
  styleUrl: './system-settings-page.scss',
})
export class SystemSettingsPage {
  shopConfigForm: FormGroup;
  erpConfigForm: FormGroup;
  private fb = inject(FormBuilder);

  constructor() {
    // Initialize Shop Configuration Form
    this.shopConfigForm = this.fb.group({
      shopName: ['', Validators.required],
      baseUrl: ['', Validators.required],
    });

    // Initialize ERP Configuration Form
    this.erpConfigForm = this.fb.group({
      erpName: ['', Validators.required],
      baseUrl: ['', Validators.required],
    });
  }

  saveShopConfig() {
    if (this.shopConfigForm.valid) {
      console.log('Saving Shop Config:', this.shopConfigForm.value);
      // Add your API call here
    }
  }

  saveErpConfig() {
    if (this.erpConfigForm.valid) {
      console.log('Saving ERP Config:', this.erpConfigForm.value);
      // Add your API call here
    }
  }

  resetSystem() {
    const confirmReset = confirm(
      'Are you sure you want to reset the system? This action cannot be undone.',
    );
    if (confirmReset) {
      console.log('System reset triggered');
      // Add your reset API call here
      this.shopConfigForm.reset();
      this.erpConfigForm.reset();
    }
  }
}
