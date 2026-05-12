import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OtcCodePopup } from './otc-code-popup';

describe('OtcCodePopup', () => {
  let component: OtcCodePopup;
  let fixture: ComponentFixture<OtcCodePopup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OtcCodePopup],
    }).compileComponents();

    fixture = TestBed.createComponent(OtcCodePopup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
