import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WarehouseDetailsPage } from './warehouse-details-page';
import { provideRouter } from '@angular/router';

describe('WarehouseDetailsPage', () => {
  let component: WarehouseDetailsPage;
  let fixture: ComponentFixture<WarehouseDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WarehouseDetailsPage],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(WarehouseDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
