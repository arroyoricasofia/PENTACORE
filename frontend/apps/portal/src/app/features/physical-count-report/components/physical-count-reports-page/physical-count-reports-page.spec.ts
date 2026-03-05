import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PhysicalCountReportsPage } from './physical-count-reports-page';

describe('PhysicalCountReportsPage', () => {
  let component: PhysicalCountReportsPage;
  let fixture: ComponentFixture<PhysicalCountReportsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PhysicalCountReportsPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PhysicalCountReportsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
