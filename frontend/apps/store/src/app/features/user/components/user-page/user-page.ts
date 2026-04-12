import { Component, inject, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { EditPasswordModal } from '../edit-password-modal/edit-password-modal';
import { EditProfileModal } from '../edit-profile-modal/edit-profile-modal';
import { AuthService } from '../../../../core/services/auth-service';
import { MessageService } from 'primeng/api';

export interface UserProfile {
  fullName: string;
  companyName: string;
  email: string;
  mobileNumber: string;
  addressLine: string;
  city: string;
  province: string;
  address: string;
}

@Component({
  selector: 'app-user-page',
  imports: [CommonModule, ButtonModule, EditPasswordModal, EditProfileModal],
  templateUrl: './user-page.html',
  styleUrl: './user-page.scss',
})
export class UserPage implements OnInit {
  private titleService = inject(Title);
  private authService = inject(AuthService);
  private messageService = inject(MessageService);

  user = this.authService.currentUser;

  profile = computed<UserProfile | null>(() => {
    const u = this.user();
    if (!u) return null;

    return {
      fullName: `${u.firstName} ${u.lastName}`,
      companyName: u.customerProfile?.companyName || 'N/A',
      email: u.email,
      mobileNumber: u.contactNo || 'N/A',
      addressLine: u.customerProfile?.shippingAddress?.addressLine || '',
      city: u.customerProfile?.shippingAddress?.cityMunicipality || '',
      province: u.customerProfile?.shippingAddress?.province || '',
      address: [
        u.customerProfile?.shippingAddress?.addressLine,
        u.customerProfile?.shippingAddress?.cityMunicipality,
        u.customerProfile?.shippingAddress?.province
      ].filter(Boolean).join(', ') || 'N/A'
    };
  });

  showEditProfile = false;
  showChangePassword = false;

  onEditProfile(): void {
    this.showEditProfile = true;
  }
  onChangePassword(): void {
    this.showChangePassword = true;
  }

  onProfileSaved(updated: UserProfile): void {
    const u = this.user();
    if (!u) return;

    this.authService.updateProfile(u.id, {
      firstName: updated.fullName.split(' ')[0] || '',
      lastName: updated.fullName.split(' ').slice(1).join(' ') || '',
      companyName: updated.companyName,
      contactNo: updated.mobileNumber != null ? String(updated.mobileNumber) : null,
      addressLine: updated.addressLine,
      cityMunicipality: updated.city,
      province: updated.province,
    }).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Profile has been updated successfully.',
        });
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update profile. Please try again.',
        });
        console.error('Profile update failed', err);
      },
    });
  }

  ngOnInit() {
    this.titleService.setTitle('User Profile');
  }
}
