import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CreateFacebookPage } from './create-facebook-page';

describe('CreateFacebookPage', () => {
  let component: CreateFacebookPage;
  let fixture: ComponentFixture<CreateFacebookPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateFacebookPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CreateFacebookPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
