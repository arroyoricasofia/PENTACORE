import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectItems } from './select-items';

describe('SelectItems', () => {
  let component: SelectItems;
  let fixture: ComponentFixture<SelectItems>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectItems]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SelectItems);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
