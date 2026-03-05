import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateAdjustments } from './create-adjustments';

describe('CreateAdjustments', () => {
  let component: CreateAdjustments;
  let fixture: ComponentFixture<CreateAdjustments>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateAdjustments],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateAdjustments);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
