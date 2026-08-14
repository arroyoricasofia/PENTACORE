import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

interface BackupEntry {
  filename: string;
  size: string;
  timestamp: string;
}

@Component({
  selector: 'app-database-page',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  templateUrl: './database-page.html',
  styleUrl: './database-page.scss',
})
export class DatabasePage implements OnInit {
  private title = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  public isBackingUp = false;
  public isClearing = false;

  public backups: BackupEntry[] = [
    { filename: 'backup_2026-01-01.sql', size: '2.3 GB', timestamp: '5 days ago' },
    { filename: 'backup_2025-01-01.sql', size: '2.3 GB', timestamp: '1 year ago' },
  ];

  ngOnInit(): void {
    this.title.setTitle(`Database │ ${this.brandThemeService.companyName()}`);
  }

  onCreateBackup() {
    this.isBackingUp = true;

    setTimeout(() => {
      const newBackup: BackupEntry = {
        filename: `backup_${new Date().toISOString().split('T')[0]}.sql`,
        size: '0.1 GB',
        timestamp: 'Just now',
      };
      this.backups.unshift(newBackup);
      this.isBackingUp = false;
      alert('Backup Created Successfully!');
    }, 2000);
  }

  onClearData() {
    const confirmation = confirm(
      'CRITICAL: Are you sure you want to clear ALL data? This cannot be undone.'
    );

    if (confirmation) {
      this.isClearing = true;
      setTimeout(() => {
        this.backups = [];
        this.isClearing = false;
        alert('All data has been cleared.');
      }, 1500);
    }
  }

  onRestore(file: string) {
    if (confirm(`Do you want to restore the database using ${file}?`)) {
      alert(`Restoring from ${file}. The system will restart shortly.`);
    }
  }
}
