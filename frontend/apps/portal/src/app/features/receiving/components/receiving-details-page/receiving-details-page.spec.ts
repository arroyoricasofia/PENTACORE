import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { ReceivingDetailsPage } from './receiving-details-page';

describe('ReceivingDetailsPage', () => {
  let component: ReceivingDetailsPage;
  let fixture: ComponentFixture<ReceivingDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReceivingDetailsPage, RouterTestingModule],
    }).compileComponents();

    fixture = TestBed.createComponent(ReceivingDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
