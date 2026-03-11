import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateWarehouse } from './create-warehouse';
import { provideRouter } from '@angular/router';

describe('CreateWarehouse', () => {
  let component: CreateWarehouse;
  let fixture: ComponentFixture<CreateWarehouse>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateWarehouse],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateWarehouse);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
