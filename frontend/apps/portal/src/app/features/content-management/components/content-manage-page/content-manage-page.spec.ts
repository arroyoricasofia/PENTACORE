import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ContentManagePage } from './content-manage-page';

describe('ContentManagePage', () => {
  let component: ContentManagePage;
  let fixture: ComponentFixture<ContentManagePage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ContentManagePage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ContentManagePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
