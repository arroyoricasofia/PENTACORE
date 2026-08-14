import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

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
  protected readonly brandThemeService = inject(BrandThemeService);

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
    this.title.setTitle(`System │ ${this.brandThemeService.companyName()}`);
  }

  saveShopConfig() {
    if (this.shopConfigForm.valid) {
      // Intentionally empty: placeholder for save logic
    }
  }

  saveErpConfig() {
    if (this.erpConfigForm.valid) {
      // Intentionally empty: placeholder for save logic
    }
  }

  resetSystem() {
    const confirmReset = confirm(
      'Are you sure you want to reset the system? This action cannot be undone.'
    );
    if (confirmReset) {
      this.shopConfigForm.reset();
      this.erpConfigForm.reset();
    }
  }
}
