import {Component, inject} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

interface ChatMessage {
  type: 'text' | 'image' | 'file';
  text?: string;
  imageUrl?: string;
  fileData?: { name: string; size: string };
  sender: 'user' | 'bot';
  time: Date;
}

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat.html',
  styleUrl: './chat.scss',
})
export class Chat {
  isChatOpen = false;
  isCalling = false;
  newMessage = '';
  selectedPreviewImage: string | null = null;
  protected brandThemeService = inject(BrandThemeService);

  messages: ChatMessage[] = [];

  toggleChat() {
    this.isChatOpen = !this.isChatOpen;
  }

  startCall() {
    this.isCalling = true;
  }

  endCall() {
    this.isCalling = false;
  }

  openPreviewImage(url?: string) {
    if (url) {
      this.selectedPreviewImage = url;
    }
  }

  closePreviewImage(event?: Event) {
    if (event && event.target !== event.currentTarget) {
      return;
    }
    this.selectedPreviewImage = null;
  }

  sendMessage() {
    if (this.newMessage.trim()) {
      this.messages.push({
        type: 'text',
        text: this.newMessage,
        sender: 'user',
        time: new Date(),
      });
      this.newMessage = '';
    }
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e: ProgressEvent<FileReader>) => {
          this.messages.push({
            type: 'image',
            imageUrl: e.target?.result as string,
            sender: 'user',
            time: new Date(),
          });
        };
        reader.readAsDataURL(file);
      } else {
        this.messages.push({
          type: 'file',
          fileData: {
            name: file.name,
            size: (file.size / 1024).toFixed(1) + ' KB',
          },
          sender: 'user',
          time: new Date(),
        });
      }
    }
    input.value = '';
  }

  onImageSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e: ProgressEvent<FileReader>) => {
        this.messages.push({
          type: 'image',
          imageUrl: e.target?.result as string,
          sender: 'user',
          time: new Date(),
        });
      };
      reader.readAsDataURL(file);
    }
    input.value = '';
  }
}
