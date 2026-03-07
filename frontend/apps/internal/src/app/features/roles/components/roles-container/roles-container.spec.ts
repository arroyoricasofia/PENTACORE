import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RolesContainer } from './roles-container';

describe('RolesContainer', () => {
  let component: RolesContainer;
  let fixture: ComponentFixture<RolesContainer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RolesContainer],
    }).compileComponents();

    fixture = TestBed.createComponent(RolesContainer);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
