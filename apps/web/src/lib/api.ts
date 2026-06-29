import {
  calcularProgresoProyecto,
  proyectosDemo,
  tareasDemo,
  type Proyecto,
  type Tarea
} from "@ori-tareas/shared";

type ProyectoConProgreso = Proyecto & {
  progress: ReturnType<typeof calcularProgresoProyecto>;
};

async function obtenerJson<T>(url: string, fallback: T): Promise<T> {
  try {
    const respuesta = await fetch(url, {
      credentials: "include",
      headers: {
        Accept: "application/json"
      }
    });

    if (!respuesta.ok) return fallback;

    return (await respuesta.json()) as T;
  } catch {
    return fallback;
  }
}

export function obtenerProyectos() {
  const fallback = proyectosDemo.map((proyecto) => ({
    ...proyecto,
    progress: calcularProgresoProyecto(proyecto.id, tareasDemo)
  }));

  return obtenerJson<ProyectoConProgreso[]>("/api/projects", fallback);
}

export function obtenerTareas() {
  return obtenerJson<Tarea[]>("/api/tasks", tareasDemo);
}
