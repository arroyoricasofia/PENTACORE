import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReceivingDetailsPage } from './receiving-details-page';

describe('ReceivingDetailsPage', () => {
  let component: ReceivingDetailsPage;
  let fixture: ComponentFixture<ReceivingDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReceivingDetailsPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReceivingDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
