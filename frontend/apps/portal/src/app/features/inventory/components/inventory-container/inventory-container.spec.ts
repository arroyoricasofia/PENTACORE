import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { InventoryContainer } from './inventory-container';

describe('InventoryContainer', () => {
  let component: InventoryContainer;
  let fixture: ComponentFixture<InventoryContainer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InventoryContainer],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryContainer);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
