import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WarehousePage } from './warehouse-page';
import { provideRouter } from '@angular/router';

describe('WarehousePage', () => {
  let component: WarehousePage;
  let fixture: ComponentFixture<WarehousePage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WarehousePage],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(WarehousePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
