import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FeedbackPage } from './feedback-page';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('FeedbackPage', () => {
  let component: FeedbackPage;
  let fixture: ComponentFixture<FeedbackPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FeedbackPage],
      providers: [MessageService, ConfirmationService],
    }).compileComponents();

    fixture = TestBed.createComponent(FeedbackPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
