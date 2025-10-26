import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { io, Socket } from 'socket.io-client';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App implements OnInit, OnDestroy {
  title = 'Monitor PC - Múltiples Dispositivos';
  
  socket: Socket | null = null;
  serverUrl = signal('http://localhost:3000');
  
  // Estado de conexión
  connectionStatus = signal('Desconectado');
  statusClass = signal('disconnected');
  
  // Datos de esta PC
  hostname = signal('-');
  ip = signal('-');
  mac = signal('-');
  platform = signal('-');
  timestamp = signal('-');

  // Lista de todas las PCs
  allPCs = signal<any[]>([]);
  connectedCount = signal(0);

  ngOnInit() {
    const savedUrl = localStorage.getItem('pcMonitorServer');
    if (savedUrl) {
      this.serverUrl.set(savedUrl);
    }
    
    setTimeout(() => this.connectServer(), 1000);
  }

  ngOnDestroy() {
    this.disconnectServer();
  }

  connectServer() {
    const url = this.serverUrl().trim();
    
    if (!url) {
      alert('Ingresa una URL válida');
      return;
    }

    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }

    console.log('Conectando a:', url);
    this.updateStatus('Conectando...', 'disconnected');
    
    try {
      this.socket = io(url, {
        timeout: 10000,
        reconnectionAttempts: 3,
        transports: ['websocket', 'polling']
      });

      this.setupSocketEvents();
      
    } catch (error) {
      console.error('Error:', error);
      this.updateStatus('Error de conexión', 'disconnected');
    }
  }

  disconnectServer() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.updateStatus('Desconectado', 'disconnected');
    this.clearDisplay();
    this.allPCs.set([]);
    this.connectedCount.set(0);
  }

  setupSocketEvents() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('✅ Conectado al servidor');
      this.updateStatus('Conectado ✅', 'connected');
      this.getAllPCs();
    });

    this.socket.on('disconnect', () => {
      console.log('❌ Desconectado');
      this.updateStatus('Desconectado ❌', 'disconnected');
    });

    this.socket.on('connect_error', (error: any) => {
      console.error('❌ Error de conexión:', error);
      this.updateStatus('Error de conexión', 'disconnected');
    });

    // Escuchar eventos de información
    this.socket.on('pc-info', (data: any) => this.updateDisplay(data));
    this.socket.on('pc-info-updated', (data: any) => this.updateDisplay(data));
    
    // Escuchar lista de todas las PCs
    this.socket.on('all-pcs-list', (pcs: any[]) => {
      this.allPCs.set(pcs);
      this.connectedCount.set(pcs.length);
    });
  }

  updateStatus(message: string, type: string) {
    this.connectionStatus.set(message);
    this.statusClass.set(type);
  }

  updateDisplay(data: any) {
    this.hostname.set(data.hostname || '-');
    this.ip.set(data.ip || '-');
    this.mac.set(data.mac || '-');
    this.platform.set(data.platform || '-');
    this.timestamp.set(new Date().toLocaleString());
  }

  clearDisplay() {
    this.hostname.set('-');
    this.ip.set('-');
    this.mac.set('-');
    this.platform.set('-');
    this.timestamp.set('-');
  }

  requestUpdate() {
    if (this.socket?.connected) {
      this.socket.emit('refresh-info');
    } else {
      alert('Primero conecta al servidor');
    }
  }

  getAllPCs() {
    if (this.socket?.connected) {
      this.socket.emit('get-all-pcs');
    }
  }

  refreshAllPCs() {
    this.getAllPCs();
  }

  onServerUrlChange(event: Event) {
    const input = event.target as HTMLInputElement;
    this.serverUrl.set(input.value);
    localStorage.setItem('pcMonitorServer', input.value);
  }

  testServeo() {
    const serveoUrl = prompt('Ingresa tu URL de Serveo (ej: https://abc123.serveo.net):', 'https://tu-servidor.serveo.net');
    if (serveoUrl) {
      this.serverUrl.set(serveoUrl);
      this.connectServer();
    }
  }
}