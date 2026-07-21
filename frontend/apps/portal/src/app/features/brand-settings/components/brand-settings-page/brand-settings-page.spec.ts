import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BrandSettingsPage } from './brand-settings-page';

describe('BrandSettingsPage', () => {
  let component: BrandSettingsPage;
  let fixture: ComponentFixture<BrandSettingsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BrandSettingsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(BrandSettingsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
