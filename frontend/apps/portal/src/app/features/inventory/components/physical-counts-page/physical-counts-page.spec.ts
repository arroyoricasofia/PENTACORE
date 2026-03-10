import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PhysicalCountsPage } from './physical-counts-page';

describe('PhysicalCountsPage', () => {
  let component: PhysicalCountsPage;
  let fixture: ComponentFixture<PhysicalCountsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PhysicalCountsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(PhysicalCountsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
