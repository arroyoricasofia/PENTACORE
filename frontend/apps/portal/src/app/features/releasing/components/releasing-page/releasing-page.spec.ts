import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReleasingPage } from './releasing-page';

describe('ReleasingPage', () => {
  let component: ReleasingPage;
  let fixture: ComponentFixture<ReleasingPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReleasingPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReleasingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
