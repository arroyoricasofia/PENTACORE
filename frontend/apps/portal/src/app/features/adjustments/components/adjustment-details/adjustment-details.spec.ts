import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdjustmentDetails } from './adjustment-details';
import { provideRouter } from '@angular/router';

describe('AdjustmentDetails', () => {
  let component: AdjustmentDetails;
  let fixture: ComponentFixture<AdjustmentDetails>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdjustmentDetails],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(AdjustmentDetails);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
