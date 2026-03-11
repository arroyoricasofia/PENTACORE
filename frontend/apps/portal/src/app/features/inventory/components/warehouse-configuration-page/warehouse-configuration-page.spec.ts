import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WarehouseConfigurationPage } from './warehouse-configuration-page';

describe('WarehouseConfigurationPage', () => {
  let component: WarehouseConfigurationPage;
  let fixture: ComponentFixture<WarehouseConfigurationPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WarehouseConfigurationPage],
    }).compileComponents();

    fixture = TestBed.createComponent(WarehouseConfigurationPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
