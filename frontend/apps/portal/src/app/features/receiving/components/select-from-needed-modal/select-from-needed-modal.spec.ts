import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectFromNeededModal } from './select-from-needed-modal';

describe('SelectFromNeededModal', () => {
  let component: SelectFromNeededModal;
  let fixture: ComponentFixture<SelectFromNeededModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectFromNeededModal],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectFromNeededModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
