import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditProfileModal } from './edit-profile-modal';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('EditProfileModal', () => {
  let component: EditProfileModal;
  let fixture: ComponentFixture<EditProfileModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditProfileModal],
      providers: [MessageService, ConfirmationService],
    }).compileComponents();

    fixture = TestBed.createComponent(EditProfileModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
