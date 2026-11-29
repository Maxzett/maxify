import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ChartConfiguration } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { forkJoin } from 'rxjs';
import {
  ComentariosPorDia,
  ComentariosPorPublicacion,
  IngresosPorUsuario,
  MeGustaPorDia,
  PublicacionesPorUsuario,
  RangoFechas,
  VisitasPorPerfil,
} from '../../../core/models/estadisticas.interface';
import { EstadisticasService } from '../../../core/services/estadisticas.service';
import { NotificacionesService } from '../../../core/services/notificaciones.service';
import { TruncarPipe } from '../../../shared/pipes/truncar.pipe';

// Escala de tonos tierra del diseño "Cálido editorial".
const PALETA = [
  '#C2410C',
  '#E08A5A',
  '#8C6E54',
  '#3F7D4E',
  '#A8A29E',
  '#D9A441',
  '#6B4F3A',
  '#B4533C',
  '#7A8B6F',
  '#57534E',
];

interface Atajo {
  etiqueta: string;
  dias: number;
}

// Fecha local en formato AAAA-MM-DD (el de <input type="date"> y la API).
function aTexto(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

function haceDias(dias: number): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() - (dias - 1));
  return aTexto(fecha);
}

// Fecha AAAA-MM-DD → DD/MM para el eje X de los gráficos por día.
const diaMes = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;

// Dashboard / Estadísticas: seis gráficos de tipos distintos para el lapso
// elegido (tres del Sprint 4 y tres del Sprint 5). Cada cambio de fechas
// vuelve a pedir todos los datos en paralelo con forkJoin.
@Component({
  selector: 'app-estadisticas',
  imports: [BaseChartDirective, MatButtonModule, MatProgressSpinnerModule],
  templateUrl: './estadisticas.html',
  styleUrl: './estadisticas.scss',
})
export class Estadisticas {
  private servicio = inject(EstadisticasService);
  private notificaciones = inject(NotificacionesService);
  private truncar = new TruncarPipe();

  readonly hoy = aTexto(new Date());
  readonly atajos: Atajo[] = [
    { etiqueta: '7 días', dias: 7 },
    { etiqueta: '30 días', dias: 30 },
    { etiqueta: '90 días', dias: 90 },
    { etiqueta: '1 año', dias: 365 },
  ];

  desde = signal(haceDias(30));
  hasta = signal(this.hoy);
  rangoInvalido = computed(() => !this.desde() || !this.hasta() || this.desde() > this.hasta());

  cargando = signal(false);
  error = signal<string | null>(null);
  publicaciones = signal<PublicacionesPorUsuario[]>([]);
  comentarios = signal<ComentariosPorDia>({ total: 0, dias: [] });
  porPublicacion = signal<ComentariosPorPublicacion[]>([]);
  // Sprint 5
  ingresos = signal<IngresosPorUsuario[]>([]);
  visitas = signal<VisitasPorPerfil[]>([]);
  meGusta = signal<MeGustaPorDia>({ total: 0, dias: [] });

  totalIngresos = computed(() => this.ingresos().reduce((s, i) => s + i.cantidad, 0));
  totalVisitas = computed(() => this.visitas().reduce((s, v) => s + v.cantidad, 0));
  totalPublicaciones = computed(() => this.publicaciones().reduce((s, p) => s + p.cantidad, 0));
  promedioDiario = computed(() => {
    const { total, dias } = this.comentarios();
    return dias.length ? (total / dias.length).toFixed(1).replace('.', ',') : '0';
  });

  // Colores de texto y grilla tomados de las variables CSS (claro / oscuro).
  private estilos = getComputedStyle(document.documentElement);
  private colorTexto = this.estilos.getPropertyValue('--color-texto-2').trim() || '#57534e';
  private colorGrilla = this.estilos.getPropertyValue('--color-borde').trim() || '#ebe3d6';
  private colorFondo = this.estilos.getPropertyValue('--color-superficie').trim() || '#fffdf9';

  // Gráfico 1 (dona): publicaciones por usuario.
  graficoPublicaciones = computed<ChartConfiguration<'doughnut'>['data']>(() => ({
    labels: this.publicaciones().map((p) => `@${p.username}`),
    datasets: [
      {
        data: this.publicaciones().map((p) => p.cantidad),
        backgroundColor: this.publicaciones().map((_, i) => PALETA[i % PALETA.length]),
        borderColor: this.colorFondo,
        borderWidth: 3,
        hoverOffset: 8,
      },
    ],
  }));
  opcionesDona: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '62%',
    plugins: {
      // En el celular la leyenda va abajo para que la dona no quede chiquita.
      legend: {
        position: window.innerWidth < 600 ? 'bottom' : 'right',
        labels: { color: this.colorTexto, usePointStyle: true, boxWidth: 8 },
      },
      tooltip: {
        callbacks: {
          label: (c) => ` ${c.parsed} ${c.parsed === 1 ? 'publicación' : 'publicaciones'}`,
        },
      },
    },
  };

  // Gráfico 2 (línea): comentarios por día.
  graficoComentarios = computed<ChartConfiguration<'line'>['data']>(() => ({
    labels: this.comentarios().dias.map((d) => diaMes(d.fecha)),
    datasets: [
      {
        data: this.comentarios().dias.map((d) => d.cantidad),
        label: 'Comentarios',
        borderColor: PALETA[0],
        backgroundColor: 'rgba(194, 65, 12, 0.12)',
        pointBackgroundColor: PALETA[0],
        pointRadius: this.comentarios().dias.length > 60 ? 0 : 3,
        fill: true,
        // monotone: suaviza la curva sin que baje de 0 entre dos puntos.
        cubicInterpolationMode: 'monotone',
      },
    ],
  }));
  opcionesLinea: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: this.colorTexto, maxTicksLimit: 10 }, grid: { display: false } },
      y: {
        beginAtZero: true,
        ticks: { color: this.colorTexto, precision: 0 },
        grid: { color: this.colorGrilla },
      },
    },
  };

  // Gráfico 3 (barras horizontales): comentarios por publicación.
  graficoPorPublicacion = computed<ChartConfiguration<'bar'>['data']>(() => ({
    labels: this.porPublicacion().map((p) => this.truncar.transform(p.titulo, 32)),
    datasets: [
      {
        data: this.porPublicacion().map((p) => p.cantidad),
        label: 'Comentarios',
        backgroundColor: this.porPublicacion().map((_, i) => (i === 0 ? PALETA[0] : PALETA[1])),
        borderRadius: 6,
        maxBarThickness: 28,
      },
    ],
  }));
  opcionesBarras: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y',
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          title: (items) => this.porPublicacion()[items[0].dataIndex]?.titulo ?? '',
          afterTitle: (items) => `de @${this.porPublicacion()[items[0].dataIndex]?.autor ?? ''}`,
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: { color: this.colorTexto, precision: 0 },
        grid: { color: this.colorGrilla },
      },
      y: { ticks: { color: this.colorTexto }, grid: { display: false } },
    },
  };

  // ---------------------------------------------------------------- Sprint 5

  // Gráfico 4 (barras verticales): ingresos (login) por usuario.
  graficoIngresos = computed<ChartConfiguration<'bar'>['data']>(() => ({
    labels: this.ingresos().map((i) => `@${i.username}`),
    datasets: [
      {
        data: this.ingresos().map((i) => i.cantidad),
        label: 'Ingresos',
        backgroundColor: this.ingresos().map((_, i) => PALETA[i % PALETA.length]),
        borderRadius: 6,
        maxBarThickness: 40,
      },
    ],
  }));
  opcionesIngresos: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (c) => ` ${c.parsed.y} ${c.parsed.y === 1 ? 'ingreso' : 'ingresos'}`,
        },
      },
    },
    scales: {
      x: { ticks: { color: this.colorTexto }, grid: { display: false } },
      y: {
        beginAtZero: true,
        ticks: { color: this.colorTexto, precision: 0 },
        grid: { color: this.colorGrilla },
      },
    },
  };

  // Gráfico 5 (área polar): visitas que recibió el perfil de cada usuario.
  graficoVisitas = computed<ChartConfiguration<'polarArea'>['data']>(() => ({
    labels: this.visitas().map((v) => `@${v.username}`),
    datasets: [
      {
        data: this.visitas().map((v) => v.cantidad),
        // Los colores de la paleta con transparencia (cc) para ver las capas.
        backgroundColor: this.visitas().map((_, i) => `${PALETA[i % PALETA.length]}cc`),
        borderColor: this.colorFondo,
        borderWidth: 2,
      },
    ],
  }));
  opcionesVisitas: ChartConfiguration<'polarArea'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: window.innerWidth < 600 ? 'bottom' : 'right',
        labels: { color: this.colorTexto, usePointStyle: true, boxWidth: 8 },
      },
      tooltip: {
        callbacks: {
          label: (c) => {
            const visitas = c.parsed.r;
            const personas = this.visitas()[c.dataIndex]?.visitantes ?? 0;
            return ` ${visitas} ${visitas === 1 ? 'visita' : 'visitas'} de ${personas} ${personas === 1 ? 'persona' : 'personas'}`;
          },
        },
      },
    },
    scales: {
      r: {
        beginAtZero: true,
        // Los números de la escala van sobre un fondo del color de la tarjeta
        // para que se lean encima de las porciones.
        ticks: {
          color: this.colorTexto,
          precision: 0,
          backdropColor: this.colorFondo,
          backdropPadding: 2,
          z: 1,
        },
        grid: { color: this.colorGrilla },
      },
    },
  };

  // Gráfico 6 (línea escalonada con área): "me gusta" otorgados por día.
  graficoMeGusta = computed<ChartConfiguration<'line'>['data']>(() => ({
    labels: this.meGusta().dias.map((d) => diaMes(d.fecha)),
    datasets: [
      {
        data: this.meGusta().dias.map((d) => d.cantidad),
        label: 'Me gusta',
        borderColor: PALETA[3],
        backgroundColor: 'rgba(63, 125, 78, 0.15)',
        pointRadius: 0,
        fill: true,
        // stepped: cada día es un escalón (se distingue de la línea de comentarios).
        stepped: 'middle',
      },
    ],
  }));
  opcionesMeGusta: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: this.colorTexto, maxTicksLimit: 10 }, grid: { display: false } },
      y: {
        beginAtZero: true,
        ticks: { color: this.colorTexto, precision: 0 },
        grid: { color: this.colorGrilla },
      },
    },
  };

  constructor() {
    // Cada vez que cambia el lapso (y es válido) se vuelven a pedir los datos.
    effect(() => {
      const rango: RangoFechas = { desde: this.desde(), hasta: this.hasta() };
      if (this.rangoInvalido()) return;
      untracked(() => this.cargar(rango));
    });
  }

  aplicarAtajo(atajo: Atajo): void {
    this.hasta.set(this.hoy);
    this.desde.set(haceDias(atajo.dias));
  }

  atajoActivo(atajo: Atajo): boolean {
    return this.hasta() === this.hoy && this.desde() === haceDias(atajo.dias);
  }

  cambiarDesde(evento: Event): void {
    this.desde.set((evento.target as HTMLInputElement).value);
  }

  cambiarHasta(evento: Event): void {
    this.hasta.set((evento.target as HTMLInputElement).value);
  }

  cargar(rango: RangoFechas = { desde: this.desde(), hasta: this.hasta() }): void {
    this.cargando.set(true);
    this.error.set(null);
    forkJoin({
      publicaciones: this.servicio.publicacionesPorUsuario(rango),
      comentarios: this.servicio.comentariosPorDia(rango),
      porPublicacion: this.servicio.comentariosPorPublicacion(rango),
      ingresos: this.servicio.ingresosPorUsuario(rango),
      visitas: this.servicio.visitasPorPerfil(rango),
      meGusta: this.servicio.meGustaPorDia(rango),
    }).subscribe({
      next: (datos) => {
        this.publicaciones.set(datos.publicaciones);
        this.comentarios.set(datos.comentarios);
        this.porPublicacion.set(datos.porPublicacion);
        this.ingresos.set(datos.ingresos);
        this.visitas.set(datos.visitas);
        this.meGusta.set(datos.meGusta);
        this.cargando.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.cargando.set(false);
        this.error.set(this.notificaciones.mensajeDeError(error));
      },
    });
  }
}
