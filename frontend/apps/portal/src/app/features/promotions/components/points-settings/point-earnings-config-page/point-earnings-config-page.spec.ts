import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PointEarningsConfigPage } from './point-earnings-config-page';

describe('PointEarningsConfigPage', () => {
  let component: PointEarningsConfigPage;
  let fixture: ComponentFixture<PointEarningsConfigPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PointEarningsConfigPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PointEarningsConfigPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
