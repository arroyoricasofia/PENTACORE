import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AddressSelectDialogue } from './address-select-dialogue';

describe('AddressSelectDialogue', () => {
  let component: AddressSelectDialogue;
  let fixture: ComponentFixture<AddressSelectDialogue>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddressSelectDialogue],
      providers: [
        MessageService,
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AddressSelectDialogue);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
