import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReleasingDetailsPage } from './releasing-details-page';

describe('ReleasingDetailsPage', () => {
  let component: ReleasingDetailsPage;
  let fixture: ComponentFixture<ReleasingDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReleasingDetailsPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReleasingDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
