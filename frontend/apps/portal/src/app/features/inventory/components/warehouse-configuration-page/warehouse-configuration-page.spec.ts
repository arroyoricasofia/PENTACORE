import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { WarehouseConfigurationPage } from './warehouse-configuration-page';

describe('WarehouseConfigurationPage', () => {
  let component: WarehouseConfigurationPage;
  let fixture: ComponentFixture<WarehouseConfigurationPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WarehouseConfigurationPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(WarehouseConfigurationPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
