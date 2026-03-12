import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddAttachmentsModal } from './add-attachments-modal';

describe('AddAttachmentsModal', () => {
  let component: AddAttachmentsModal;
  let fixture: ComponentFixture<AddAttachmentsModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddAttachmentsModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddAttachmentsModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
