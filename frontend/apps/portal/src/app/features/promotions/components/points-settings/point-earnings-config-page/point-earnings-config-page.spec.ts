import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PointEarningsConfigPage } from './point-earnings-config-page';
import { provideRouter } from '@angular/router';

describe('PointEarningsConfigPage', () => {
  let component: PointEarningsConfigPage;
  let fixture: ComponentFixture<PointEarningsConfigPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PointEarningsConfigPage],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PointEarningsConfigPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
