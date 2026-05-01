import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GuestHeader } from './guest-header';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('GuestHeader', () => {
  let component: GuestHeader;
  let fixture: ComponentFixture<GuestHeader>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GuestHeader],
      providers: [provideRouter([]), MessageService, ConfirmationService],
    }).compileComponents();

    fixture = TestBed.createComponent(GuestHeader);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
