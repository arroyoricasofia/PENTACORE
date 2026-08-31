import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { CreateReportModal } from './create-report-modal';

describe('CreateReportModal', () => {
  let component: CreateReportModal;
  let fixture: ComponentFixture<CreateReportModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateReportModal],
      providers: [provideHttpClient(), provideNoopAnimations()],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateReportModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
