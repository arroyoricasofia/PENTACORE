import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-system-settings-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ButtonModule],
  templateUrl: './system-settings-page.html',
  styleUrl: './system-settings-page.scss',
})
export class SystemSettingsPage implements OnInit {
  shopConfigForm: FormGroup;
  erpConfigForm: FormGroup;
  private fb = inject(FormBuilder);
  private title = inject(Title);

  constructor() {
    this.shopConfigForm = this.fb.group({
      shopName: ['', Validators.required],
      baseUrl: ['', Validators.required],
    });

    this.erpConfigForm = this.fb.group({
      erpName: ['', Validators.required],
      baseUrl: ['', Validators.required],
    });
  }

  ngOnInit(): void {
    this.title.setTitle('System │ Pentacore');
  }

  saveShopConfig() {
    if (this.shopConfigForm.valid) {
      console.log('Saving Shop Config:', this.shopConfigForm.value);
    }
  }

  saveErpConfig() {
    if (this.erpConfigForm.valid) {
      console.log('Saving ERP Config:', this.erpConfigForm.value);
    }
  }

  resetSystem() {
    const confirmReset = confirm(
      'Are you sure you want to reset the system? This action cannot be undone.',
    );
    if (confirmReset) {
      console.log('System reset triggered');
      this.shopConfigForm.reset();
      this.erpConfigForm.reset();
    }
  }
}
