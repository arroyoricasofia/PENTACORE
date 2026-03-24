import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { EditPasswordModal } from '../edit-password-modal/edit-password-modal';
import { EditProfileModal } from '../edit-profile-modal/edit-profile-modal';

export interface UserProfile {
  fullName: string;
  companyName: string;
  email: string;
  mobileNumber: string;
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
  profile: UserProfile = {
    fullName: 'Juan Dela Cruz',
    companyName: 'PENTACORE',
    email: 'ju***************@gmail.com',
    mobileNumber: '+63 09123456789',
    address: 'Mandaluyong City, Metro Manila, Philippines',
  };

  showEditProfile = false;
  showChangePassword = false;

  // Update methods:
  onEditProfile(): void {
    this.showEditProfile = true;
  }
  onChangePassword(): void {
    this.showChangePassword = true;
  }

  onProfileSaved(updated: UserProfile): void {
    this.profile = { ...updated };
  }

  ngOnInit() {
    this.titleService.setTitle('User Profile');
  }
}
