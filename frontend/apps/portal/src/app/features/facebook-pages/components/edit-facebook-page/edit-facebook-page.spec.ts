import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { EditFacebookPage } from './edit-facebook-page';

describe('EditFacebookPage', () => {
  let component: EditFacebookPage;
  let fixture: ComponentFixture<EditFacebookPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditFacebookPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(EditFacebookPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
