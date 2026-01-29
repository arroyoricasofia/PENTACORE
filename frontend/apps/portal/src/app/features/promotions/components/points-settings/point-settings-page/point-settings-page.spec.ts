import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PointSettingsPage } from './point-settings-page';

describe('PointSettingsPage', () => {
  let component: PointSettingsPage;
  let fixture: ComponentFixture<PointSettingsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PointSettingsPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PointSettingsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
