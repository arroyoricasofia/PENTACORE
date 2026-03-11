import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PromotionsLayout } from './promotions-layout';
import { provideRouter } from '@angular/router';

describe('PromotionsLayout', () => {
  let component: PromotionsLayout;
  let fixture: ComponentFixture<PromotionsLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PromotionsLayout],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PromotionsLayout);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
