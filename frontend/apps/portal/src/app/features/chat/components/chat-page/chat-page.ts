import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';

interface Contact {
  name: string;
  lastMsg: string;
}

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    ButtonModule,
  ],
  templateUrl: './chat-page.html',
  styleUrl: './chat-page.scss',
})
export class ChatPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Chat | Pentacore');
  }

  searchQuery = '';
  newMessage = '';
  filteredContacts: string[] = [];

  contacts: Contact[] = [
    { name: 'Juana Dela Cruz', lastMsg: 'Lorem ipsum dolor sit amet...' },
    { name: 'Juana Rey Dela Cruz', lastMsg: 'Lorem ipsum dolor sit amet...' },
  ];

  messages = [
    { text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.', sent: false },
    { text: 'Ok po.', sent: true },
  ];

  selectedContact: Contact = this.contacts[0];

  selectContact(contact: Contact) {
    this.selectedContact = contact;
  }

  onSearchComplete(event: AutoCompleteCompleteEvent) {
    this.filteredContacts = this.contacts
      .map(c => c.name)
      .filter(name => name.toLowerCase().includes(event.query.toLowerCase()));
  }

  sendMessage() {
    if (this.newMessage.trim()) {
      this.messages.push({ text: this.newMessage, sent: true });
      this.newMessage = '';
    }
  }

  triggerAction(type: string) {
    alert(`${type} clicked`);
  }
}
