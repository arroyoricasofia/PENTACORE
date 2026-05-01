import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserPage } from './user-page';
import { AuthService } from '../../../../core/services/auth-service';
import { signal } from '@angular/core';
import { User } from '@pentacore/models';
import { vi } from 'vitest';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Title } from '@angular/platform-browser';

describe('UserPage', () => {
  let component: UserPage;
  let fixture: ComponentFixture<UserPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserPage],
      providers: [
        {
          provide: AuthService,
          useValue: {
            currentUser: signal<User | null>(null),
            updateProfile: vi.fn(),
          },
        },
        MessageService,
        ConfirmationService,
        Title,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
