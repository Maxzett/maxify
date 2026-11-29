import { Directive, ElementRef, OnDestroy, OnInit, inject, output } from '@angular/core';

// Sprint 5 – Directiva de atributo para el scroll infinito:
//   <div appScrollInfinito (alcanzado)="servicio.cargarMas()"></div>
// Se pone en un elemento "centinela" al final de la lista. Con un
// IntersectionObserver (API del navegador) detecta cuándo ese elemento entra
// en pantalla y emite (alcanzado): ahí el padre pide la tanda siguiente.
// No hace falta escuchar el evento scroll ni calcular alturas a mano.
@Directive({ selector: '[appScrollInfinito]' })
export class ScrollInfinito implements OnInit, OnDestroy {
  private elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private observador?: IntersectionObserver;

  alcanzado = output<void>();

  ngOnInit(): void {
    this.observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) this.alcanzado.emit();
      },
      // 300px de margen: la tanda se empieza a pedir un poco ANTES de llegar
      // al final, así el usuario casi nunca ve el spinner.
      { rootMargin: '0px 0px 300px 0px' },
    );
    this.observador.observe(this.elemento.nativeElement);
  }

  // Al destruirse (cambio de página o fin de la lista) se deja de observar.
  ngOnDestroy(): void {
    this.observador?.disconnect();
  }
}
