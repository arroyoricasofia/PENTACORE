import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MessageService } from 'primeng/api';

import { ChooseOptionsModal } from './choose-options-modal';

describe('ChooseOptionsModal', () => {
  let component: ChooseOptionsModal;
  let fixture: ComponentFixture<ChooseOptionsModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChooseOptionsModal],
      providers: [
        provideNoopAnimations(),
      ],
    })
      .overrideComponent(ChooseOptionsModal, {
        add: {
          providers: [MessageService],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ChooseOptionsModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
