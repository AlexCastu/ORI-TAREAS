import {
  AlertTriangle,
  Archive,
  CalendarDays,
  Check,
  ChevronDown,
  Download,
  Eye,
  FileText,
  Folder,
  Image as ImageIcon,
  KanbanSquare,
  LayoutDashboard,
  ListChecks,
  LockKeyhole,
  LogOut,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings2,
  Trash2,
  Upload
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";

import {
  calcularProgresoProyecto,
  type ArchivoProyecto,
  type ColorProyecto,
  type EstadoTarea,
  type PrioridadTarea,
  type Proyecto,
  type Tarea
} from "@ori-tareas/shared";

import {
  cargarEstado,
  coloresProyectoDisponibles,
  crearEstadoInicial,
  crearExportacion,
  descargarJson,
  generarId,
  guardarEstado,
  limpiarEstadoGuardado,
  parsearImportacion,
  type AcentoApp,
  type AjustesApp,
  type DensidadApp,
  type EstadoApp,
  type TemaApp,
  type VistaApp
} from "./lib/local-store";

type TareaConMetricas = Tarea & {
  subtaskDone: number;
  subtaskTotal: number;
  commentCount: number;
};

type ProyectoConProgreso = Proyecto & {
  progress: ReturnType<typeof calcularProgresoProyecto>;
};

type ModalActivo = "tarea" | "proyecto" | null;
type FiltroEstado = "all" | EstadoTarea;
type FiltroProyecto = "all" | string;
type Confirmacion = {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
};

const vistas: Array<{
  id: VistaApp;
  label: string;
  icon: ReactNode;
}> = [
  { id: "inicio", label: "Inicio", icon: <LayoutDashboard size={18} /> },
  { id: "proyectos", label: "Proyectos", icon: <Folder size={18} /> },
  { id: "tareas", label: "Tareas", icon: <ListChecks size={18} /> },
  { id: "kanban", label: "Kanban", icon: <KanbanSquare size={18} /> },
  { id: "ajustes", label: "Ajustes", icon: <Settings2 size={18} /> }
];

const estadoLabels: Record<EstadoTarea, string> = {
  pending: "Pendiente",
  in_progress: "En curso",
  paused: "En pausa",
  done: "Hecha"
};

const prioridadLabels: Record<PrioridadTarea, string> = {
  high: "Alta",
  medium: "Media",
  low: "Baja"
};

const colorLabels: Record<ColorProyecto, string> = {
  lime: "Lima",
  blue: "Azul",
  red: "Rojo",
  amber: "Ambar",
  violet: "Violeta"
};

const vistaTitulos: Record<VistaApp, string> = {
  inicio: "Hoy",
  proyectos: "Proyectos",
  tareas: "Tareas",
  kanban: "Tablero",
  ajustes: "Ajustes"
};

export function App() {
  const [estado, setEstado] = useState<EstadoApp>(() => cargarEstado());
  const [vista, setVista] = useState<VistaApp>("inicio");
  const [modalActivo, setModalActivo] = useState<ModalActivo>(null);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 220);
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>("all");
  const [filtroProyecto, setFiltroProyecto] = useState<FiltroProyecto>("all");
  const [selectedTaskId, setSelectedTaskId] = useState(() => estado.tasks[0]?.id ?? "");
  const [selectedProjectId, setSelectedProjectId] = useState(() => estado.projects[0]?.id ?? "");
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);
  const [auth, setAuth] = useState<{
    checked: boolean;
    authenticated: boolean;
    email: string;
  }>({
    checked: false,
    authenticated: false,
    email: ""
  });

  const inputImportacionRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let activo = true;

    fetch("/api/auth/session", {
      credentials: "include"
    })
      .then(async (respuesta) => {
        if (!activo) return;
        if (!respuesta.ok) {
          setAuth({ checked: true, authenticated: false, email: "" });
          return;
        }

        const data = (await respuesta.json()) as {
          authenticated: boolean;
          user?: { email?: string };
        };

        setAuth({
          checked: true,
          authenticated: data.authenticated,
          email: data.user?.email ?? ""
        });
      })
      .catch(() => {
        if (activo) setAuth({ checked: true, authenticated: false, email: "" });
      });

    return () => {
      activo = false;
    };
  }, []);

  const tareasConMetricas = useMemo(
    () =>
      estado.tasks.map((tarea) => {
        const subtareas = estado.subtasks.filter((subtarea) => subtarea.taskId === tarea.id);
        const comentarios = estado.comments.filter((comentario) => comentario.taskId === tarea.id);

        return {
          ...tarea,
          subtaskDone: subtareas.filter((subtarea) => subtarea.done).length,
          subtaskTotal: subtareas.length,
          commentCount: comentarios.length
        };
      }),
    [estado.comments, estado.subtasks, estado.tasks]
  );

  const proyectosConProgreso = useMemo<ProyectoConProgreso[]>(
    () =>
      estado.projects.map((proyecto) => ({
        ...proyecto,
        progress: calcularProgresoProyecto(proyecto.id, tareasConMetricas)
      })),
    [estado.projects, tareasConMetricas]
  );

  const tareasFiltradas = useMemo(() => {
    const texto = debouncedQuery.trim().toLowerCase();

    return tareasConMetricas
      .filter((tarea) => estado.settings.showCompleted || tarea.status !== "done")
      .filter((tarea) => filtroEstado === "all" || tarea.status === filtroEstado)
      .filter((tarea) => filtroProyecto === "all" || tarea.projectId === filtroProyecto)
      .filter((tarea) => {
        if (!texto) return true;

        const proyecto = estado.projects.find((item) => item.id === tarea.projectId);
        const tags = tarea.tags.join(" ");

        return [tarea.title, tarea.description ?? "", proyecto?.name ?? "", tags]
          .join(" ")
          .toLowerCase()
          .includes(texto);
      })
      .sort((a, b) => a.position - b.position);
  }, [
    estado.projects,
    estado.settings.showCompleted,
    filtroEstado,
    filtroProyecto,
    debouncedQuery,
    tareasConMetricas
  ]);

  const selectedTask = tareasConMetricas.find((tarea) => tarea.id === selectedTaskId) ?? null;
  const subtareasSeleccionadas = estado.subtasks
    .filter((subtarea) => subtarea.taskId === selectedTaskId)
    .sort((a, b) => a.position - b.position);
  const comentariosSeleccionados = estado.comments
    .filter((comentario) => comentario.taskId === selectedTaskId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const mostrarDetalleTarea =
    Boolean(selectedTask) && (vista === "inicio" || vista === "tareas" || vista === "kanban");

  useEffect(() => {
    guardarEstado(estado);
  }, [estado]);

  useEffect(() => {
    if (!selectedTaskId || tareasConMetricas.some((tarea) => tarea.id === selectedTaskId)) return;
    setSelectedTaskId(tareasConMetricas[0]?.id ?? "");
  }, [selectedTaskId, tareasConMetricas]);

  useEffect(() => {
    if (!selectedProjectId || estado.projects.some((proyecto) => proyecto.id === selectedProjectId)) {
      return;
    }
    setSelectedProjectId(estado.projects[0]?.id ?? "");
  }, [estado.projects, selectedProjectId]);

  useEffect(() => {
    const aplicarTema = () => {
      const theme =
        estado.settings.theme === "system"
          ? window.matchMedia("(prefers-color-scheme: light)").matches
            ? "light"
            : "dark"
          : estado.settings.theme;

      document.documentElement.dataset.theme = theme;
      document.documentElement.dataset.accent = estado.settings.accent;
      document.documentElement.dataset.density = estado.settings.density;
    };

    aplicarTema();

    const media = window.matchMedia("(prefers-color-scheme: light)");
    media.addEventListener("change", aplicarTema);
    return () => media.removeEventListener("change", aplicarTema);
  }, [estado.settings]);

  function actualizarEstado(mutador: (actual: EstadoApp) => EstadoApp) {
    setMensaje("");
    setEstado((actual) => mutador(actual));
  }

  function mostrarMensaje(texto: string) {
    setMensaje(texto);
    window.setTimeout(() => setMensaje(""), 2400);
  }

  function crearProyecto(nombre: string, color: ColorProyecto) {
    actualizarEstado((actual) => ({
      ...actual,
      projects: [
        ...actual.projects,
        {
          id: generarId(),
          name: nombre,
          color,
          archived: false,
          createdAt: new Date().toISOString()
        }
      ]
    }));
    mostrarMensaje("Proyecto creado");
  }

  function crearTarea(data: {
    title: string;
    projectId: string;
    priority: PrioridadTarea;
    dueDate: string;
    tags: string[];
  }) {
    const nuevaTarea: Tarea = {
      id: generarId(),
      projectId: data.projectId,
      title: data.title,
      description: "",
      status: "pending",
      priority: data.priority,
      dueDate: data.dueDate || null,
      position: estado.tasks.length + 1,
      createdAt: new Date().toISOString(),
      completedAt: null,
      tags: data.tags,
      subtaskDone: 0,
      subtaskTotal: 0,
      commentCount: 0
    };

    actualizarEstado((actual) => ({
      ...actual,
      tasks: [...actual.tasks, nuevaTarea]
    }));
    setSelectedTaskId(nuevaTarea.id);
    setVista("tareas");
    mostrarMensaje("Tarea creada");
  }

  function actualizarTarea(taskId: string, patch: Partial<Tarea>) {
    actualizarEstado((actual) => ({
      ...actual,
      tasks: actual.tasks.map((tarea) =>
        tarea.id === taskId
          ? {
              ...tarea,
              ...patch
            }
          : tarea
      )
    }));
  }

  function cambiarEstadoTarea(taskId: string, status: EstadoTarea) {
    actualizarTarea(taskId, {
      status,
      completedAt: status === "done" ? new Date().toISOString() : null
    });
  }

  function eliminarTarea(taskId: string) {
    actualizarEstado((actual) => ({
      ...actual,
      tasks: actual.tasks.filter((tarea) => tarea.id !== taskId),
      subtasks: actual.subtasks.filter((subtarea) => subtarea.taskId !== taskId),
      comments: actual.comments.filter((comentario) => comentario.taskId !== taskId)
    }));
    mostrarMensaje("Tarea eliminada");
  }

  function eliminarProyecto(projectId: string) {
    const tareasProyecto = new Set(
      estado.tasks.filter((tarea) => tarea.projectId === projectId).map((tarea) => tarea.id)
    );

    actualizarEstado((actual) => ({
      ...actual,
      projects: actual.projects.filter((proyecto) => proyecto.id !== projectId),
      tasks: actual.tasks.filter((tarea) => tarea.projectId !== projectId),
      subtasks: actual.subtasks.filter((subtarea) => !tareasProyecto.has(subtarea.taskId)),
      comments: actual.comments.filter((comentario) => !tareasProyecto.has(comentario.taskId)),
      projectFiles: actual.projectFiles.filter((archivo) => archivo.projectId !== projectId)
    }));
    mostrarMensaje("Proyecto eliminado");
  }

  function alternarArchivoProyecto(projectId: string) {
    actualizarEstado((actual) => ({
      ...actual,
      projects: actual.projects.map((proyecto) =>
        proyecto.id === projectId ? { ...proyecto, archived: !proyecto.archived } : proyecto
      )
    }));
  }

  function crearSubtarea(taskId: string, title: string) {
    actualizarEstado((actual) => ({
      ...actual,
      subtasks: [
        ...actual.subtasks,
        {
          id: generarId(),
          taskId,
          title,
          done: false,
          position: actual.subtasks.filter((subtarea) => subtarea.taskId === taskId).length + 1
        }
      ]
    }));
  }

  function alternarSubtarea(subtaskId: string) {
    actualizarEstado((actual) => ({
      ...actual,
      subtasks: actual.subtasks.map((subtarea) =>
        subtarea.id === subtaskId ? { ...subtarea, done: !subtarea.done } : subtarea
      )
    }));
  }

  function eliminarSubtarea(subtaskId: string) {
    actualizarEstado((actual) => ({
      ...actual,
      subtasks: actual.subtasks.filter((subtarea) => subtarea.id !== subtaskId)
    }));
  }

  function crearComentario(taskId: string, body: string) {
    actualizarEstado((actual) => ({
      ...actual,
      comments: [
        ...actual.comments,
        {
          id: generarId(),
          taskId,
          author: "Alex",
          body,
          createdAt: new Date().toISOString()
        }
      ]
    }));
  }

  function moverTarea(taskId: string, status: EstadoTarea, beforeTaskId?: string) {
    actualizarEstado((actual) => {
      const tareaMovida = actual.tasks.find((tarea) => tarea.id === taskId);
      if (!tareaMovida) return actual;

      const actualizada: Tarea = {
        ...tareaMovida,
        status,
        completedAt: status === "done" ? tareaMovida.completedAt ?? new Date().toISOString() : null
      };

      const resto = actual.tasks.filter((tarea) => tarea.id !== taskId);
      const columna = resto
        .filter((tarea) => tarea.status === status)
        .sort((a, b) => a.position - b.position);
      const indiceDestino = beforeTaskId
        ? Math.max(
            0,
            columna.findIndex((tarea) => tarea.id === beforeTaskId)
          )
        : columna.length;
      const ordenada = [
        ...columna.slice(0, indiceDestino),
        actualizada,
        ...columna.slice(indiceDestino)
      ];
      const posiciones = new Map(ordenada.map((tarea, index) => [tarea.id, index + 1]));

      return {
        ...actual,
        tasks: resto
          .concat(actualizada)
          .map((tarea) =>
            posiciones.has(tarea.id) ? { ...tarea, position: posiciones.get(tarea.id)! } : tarea
          )
      };
    });
    setDraggedTaskId(null);
  }

  function actualizarAjustes(patch: Partial<AjustesApp>) {
    actualizarEstado((actual) => ({
      ...actual,
      settings: {
        ...actual.settings,
        ...patch
      }
    }));
  }

  function exportarDatos() {
    descargarJson("ori-tareas-export.json", crearExportacion(estado));
    mostrarMensaje("Exportacion generada");
  }

  async function importarDatos(file: File) {
    try {
      const raw = await file.text();
      const datos = parsearImportacion(raw);
      setEstado((actual) => ({
        ...actual,
        ...datos
      }));
      setSelectedTaskId(datos.tasks[0]?.id ?? "");
      mostrarMensaje("Datos importados");
    } catch {
      mostrarMensaje("No se pudo importar el archivo");
    } finally {
      if (inputImportacionRef.current) inputImportacionRef.current.value = "";
    }
  }

  function resetearDatos() {
    limpiarEstadoGuardado();
    const inicial = crearEstadoInicial();
    setEstado(inicial);
    setSelectedTaskId(inicial.tasks[0]?.id ?? "");
    mostrarMensaje("Datos demo restaurados");
  }

  function pedirConfirmacion(data: Confirmacion) {
    setConfirmacion(data);
  }

  function confirmarEliminarTarea(taskId: string) {
    const tarea = estado.tasks.find((item) => item.id === taskId);
    pedirConfirmacion({
      title: "Eliminar tarea",
      message: `Se eliminara "${tarea?.title ?? "esta tarea"}", sus subtareas y sus comentarios. Esta accion no se puede deshacer.`,
      confirmLabel: "Eliminar tarea",
      onConfirm: () => eliminarTarea(taskId)
    });
  }

  function confirmarEliminarProyecto(projectId: string) {
    const proyecto = estado.projects.find((item) => item.id === projectId);
    const tareasProyecto = estado.tasks.filter((tarea) => tarea.projectId === projectId).length;
    const archivosProyecto = estado.projectFiles.filter(
      (archivo) => archivo.projectId === projectId
    ).length;

    pedirConfirmacion({
      title: "Eliminar proyecto",
      message: `Se eliminara "${proyecto?.name ?? "este proyecto"}" junto con ${tareasProyecto} tarea(s) y ${archivosProyecto} archivo(s). Esta accion no se puede deshacer.`,
      confirmLabel: "Eliminar proyecto",
      onConfirm: () => eliminarProyecto(projectId)
    });
  }

  function confirmarEliminarSubtarea(subtaskId: string) {
    const subtarea = estado.subtasks.find((item) => item.id === subtaskId);
    pedirConfirmacion({
      title: "Eliminar subtarea",
      message: `Se eliminara "${subtarea?.title ?? "esta subtarea"}". Esta accion no se puede deshacer.`,
      confirmLabel: "Eliminar subtarea",
      onConfirm: () => eliminarSubtarea(subtaskId)
    });
  }

  function confirmarEliminarArchivo(fileId: string) {
    const archivo = estado.projectFiles.find((item) => item.id === fileId);
    pedirConfirmacion({
      title: "Eliminar archivo",
      message: `Se eliminara "${archivo?.name ?? "este archivo"}" del espacio del proyecto. Esta accion no se puede deshacer.`,
      confirmLabel: "Eliminar archivo",
      onConfirm: () => eliminarArchivoProyecto(fileId)
    });
  }

  function confirmarResetearDatos() {
    pedirConfirmacion({
      title: "Restaurar datos demo",
      message:
        "Se reemplazaran los proyectos, tareas, comentarios y archivos actuales por los datos demo iniciales.",
      confirmLabel: "Restaurar demo",
      onConfirm: resetearDatos
    });
  }

  function ejecutarConfirmacion() {
    const accion = confirmacion?.onConfirm;
    setConfirmacion(null);
    accion?.();
  }

  async function guardarArchivosProyecto(projectId: string, files: FileList | File[]) {
    const archivos = await Promise.all(
      Array.from(files).map(async (file) => ({
        id: generarId(),
        projectId,
        name: file.name,
        type: file.type || tipoPorExtension(file.name),
        size: file.size,
        createdAt: new Date().toISOString(),
        dataUrl: await leerArchivoComoDataUrl(file),
        textPreview: await leerPreviewTexto(file)
      }))
    );

    actualizarEstado((actual) => ({
      ...actual,
      projectFiles: [...actual.projectFiles, ...archivos]
    }));
    mostrarMensaje(`${archivos.length} archivo(s) guardado(s)`);
  }

  function eliminarArchivoProyecto(fileId: string) {
    actualizarEstado((actual) => ({
      ...actual,
      projectFiles: actual.projectFiles.filter((archivo) => archivo.id !== fileId)
    }));
    mostrarMensaje("Archivo eliminado");
  }

  async function iniciarSesion(email: string, password: string) {
    const respuesta = await fetch("/api/auth/login", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    if (!respuesta.ok) {
      mostrarMensaje("Credenciales incorrectas");
      return;
    }

    const data = (await respuesta.json()) as {
      authenticated: boolean;
      user?: { email?: string };
    };

    setAuth({
      checked: true,
      authenticated: data.authenticated,
      email: data.user?.email ?? email
    });
    mostrarMensaje("Sesion iniciada");
  }

  async function cerrarSesion() {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include"
    });
    setAuth({ checked: true, authenticated: false, email: "" });
  }

  if (!auth.checked) {
    return <AuthShell title="Cargando sesion" />;
  }

  if (!auth.authenticated) {
    return <LoginScreen onLogin={iniciarSesion} mensaje={mensaje} />;
  }

  return (
    <main className="min-h-screen bg-[var(--base)] text-[var(--text)]">
      <div className={`app-shell ${mostrarDetalleTarea ? "app-shell-with-detail" : ""}`}>
        <Sidebar
          proyectos={proyectosConProgreso}
          vista={vista}
          onVista={setVista}
          onNuevoProyecto={() => setModalActivo("proyecto")}
        />

        <section className="min-w-0 pb-24 lg:pb-0">
          <Header
            title={vistaTitulos[vista]}
            vista={vista}
            query={query}
            onQuery={setQuery}
            onNuevaTarea={() => setModalActivo("tarea")}
            email={auth.email}
            onLogout={cerrarSesion}
          />

          <div className="app-content">
            {vista === "inicio" ? (
              <InicioView
                proyectos={proyectosConProgreso}
                tareas={tareasFiltradas}
                todasLasTareas={tareasConMetricas}
                onSeleccionarTarea={setSelectedTaskId}
                onVista={setVista}
              />
            ) : null}

            {vista === "proyectos" ? (
              <ProyectosView
                proyectos={proyectosConProgreso}
                tareas={tareasConMetricas}
                archivos={estado.projectFiles}
                selectedProjectId={selectedProjectId}
                onNuevoProyecto={() => setModalActivo("proyecto")}
                onEliminarProyecto={confirmarEliminarProyecto}
                onAlternarArchivo={alternarArchivoProyecto}
                onSeleccionarProyecto={setSelectedProjectId}
                onGuardarArchivos={guardarArchivosProyecto}
                onEliminarArchivo={confirmarEliminarArchivo}
                onFiltrarProyecto={(projectId) => {
                  setFiltroProyecto(projectId);
                  setVista("tareas");
                }}
              />
            ) : null}

            {vista === "tareas" ? (
              <TareasView
                proyectos={estado.projects}
                tareas={tareasFiltradas}
                filtroEstado={filtroEstado}
                filtroProyecto={filtroProyecto}
                onFiltroEstado={setFiltroEstado}
                onFiltroProyecto={setFiltroProyecto}
                onSeleccionarTarea={setSelectedTaskId}
                onCambiarEstado={cambiarEstadoTarea}
                onEliminarTarea={confirmarEliminarTarea}
              />
            ) : null}

            {vista === "kanban" ? (
              <KanbanView
                tareas={tareasFiltradas}
                draggedTaskId={draggedTaskId}
                onDragStart={setDraggedTaskId}
                onMoverTarea={moverTarea}
                onSeleccionarTarea={setSelectedTaskId}
              />
            ) : null}

            {vista === "ajustes" ? (
              <AjustesView
                ajustes={estado.settings}
                inputImportacionRef={inputImportacionRef}
                onActualizarAjustes={actualizarAjustes}
                onExportar={exportarDatos}
                onImportar={importarDatos}
                onReset={confirmarResetearDatos}
              />
            ) : null}
          </div>
        </section>

        {mostrarDetalleTarea ? (
          <TaskDetail
            task={selectedTask}
            projects={estado.projects}
            subtasks={subtareasSeleccionadas}
            comments={comentariosSeleccionados}
            onUpdateTask={actualizarTarea}
            onChangeStatus={cambiarEstadoTarea}
            onCreateSubtask={crearSubtarea}
            onToggleSubtask={alternarSubtarea}
            onDeleteSubtask={confirmarEliminarSubtarea}
            onCreateComment={crearComentario}
            onDeleteTask={confirmarEliminarTarea}
          />
        ) : null}
      </div>

      <MobileNav vista={vista} onVista={setVista} />

      <button
        className="fixed bottom-[86px] right-5 z-30 flex h-[54px] w-[54px] items-center justify-center rounded-[18px] bg-[var(--accent)] text-[var(--accent-text)] shadow-fab lg:hidden"
        type="button"
        onClick={() => setModalActivo("tarea")}
        aria-label="Nueva tarea"
      >
        <Plus size={24} strokeWidth={2.4} />
      </button>

      {modalActivo === "tarea" ? (
        <TaskModal
          projects={estado.projects}
          onClose={() => setModalActivo(null)}
          onCreate={(data) => {
            crearTarea(data);
            setModalActivo(null);
          }}
        />
      ) : null}

      {modalActivo === "proyecto" ? (
        <ProjectModal
          onClose={() => setModalActivo(null)}
          onCreate={(nombre, color) => {
            crearProyecto(nombre, color);
            setModalActivo(null);
          }}
        />
      ) : null}

      {confirmacion ? (
        <ConfirmDialog
          confirmacion={confirmacion}
          onCancel={() => setConfirmacion(null)}
          onConfirm={ejecutarConfirmacion}
        />
      ) : null}

      {mensaje ? <div className="toast">{mensaje}</div> : null}
    </main>
  );
}

function Sidebar({
  proyectos,
  vista,
  onVista,
  onNuevoProyecto
}: {
  proyectos: ProyectoConProgreso[];
  vista: VistaApp;
  onVista: (vista: VistaApp) => void;
  onNuevoProyecto: () => void;
}) {
  return (
    <aside className="hidden border-r border-[var(--border)] bg-[var(--panel)] px-4 py-5 lg:block">
      <div className="flex items-center gap-3 px-2">
        <span className="h-[13px] w-[13px] rounded-[4px] bg-[var(--accent)]" />
        <span className="text-base font-bold">ORI Tareas</span>
      </div>

      <div className="mt-6 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm text-[var(--muted)]">
        <Search size={16} />
        <span>Buscar</span>
        <kbd className="ml-auto font-mono text-[10px] text-[var(--weak)]">⌘K</kbd>
      </div>

      <nav className="mt-6 space-y-1 text-sm">
        {vistas.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${vista === item.id ? "nav-item-active" : ""}`}
            type="button"
            onClick={() => onVista(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="mt-8">
        <div className="flex items-center justify-between px-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--weak)]">
            Proyectos
          </p>
          <button className="icon-button h-7 w-7" type="button" onClick={onNuevoProyecto}>
            <Plus size={15} />
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {proyectos.map((proyecto) => (
            <div
              key={proyecto.id}
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-[var(--secondary)]"
            >
              <span className={`project-dot project-${proyecto.color}`} />
              <span className="min-w-0 flex-1 truncate">{proyecto.name}</span>
              <span className="font-mono text-[10px] text-[var(--weak)]">
                {proyecto.progress.total}
              </span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

function Header({
  title,
  vista,
  query,
  onQuery,
  onNuevaTarea,
  email,
  onLogout
}: {
  title: string;
  vista: VistaApp;
  query: string;
  onQuery: (query: string) => void;
  onNuevaTarea: () => void;
  email: string;
  onLogout: () => void;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--base-soft)] px-5 py-4 backdrop-blur-xl lg:px-7">
      <div className="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <p className="text-sm text-[var(--muted)]">Buenas, Alex</p>
          <h1 className="mt-1 text-[23px] font-bold leading-tight tracking-normal">{title}</h1>
        </div>

        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          {vista !== "ajustes" ? (
            <label className="search-box">
              <Search size={16} />
              <input
                value={query}
                onChange={(event) => onQuery(event.target.value)}
                placeholder="Buscar tareas, proyectos o tags"
              />
            </label>
          ) : null}
          <button className="primary-button" type="button" onClick={onNuevaTarea}>
            <Plus size={18} />
            <span>Nueva tarea</span>
          </button>
          <button className="secondary-button" type="button" onClick={onLogout} title={email}>
            <LogOut size={17} />
            <span>Salir</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function AuthShell({ title }: { title: string }) {
  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-logo">
          <LockKeyhole size={22} />
        </div>
        <h1>{title}</h1>
      </section>
    </main>
  );
}

function LoginScreen({
  onLogin,
  mensaje
}: {
  onLogin: (email: string, password: string) => Promise<void>;
  mensaje: string;
}) {
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("change-me");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    await onLogin(email.trim(), password);
    setLoading(false);
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-logo">
          <LockKeyhole size={22} />
        </div>
        <h1>ORI Tareas</h1>
        <p>Acceso privado. En VPS cambia estas credenciales en `.env`.</p>

        <form className="mt-5 space-y-3" onSubmit={handleSubmit}>
          <input
            className="form-input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Email"
            autoComplete="username"
          />
          <input
            className="form-input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
            autoComplete="current-password"
          />
          <button className="primary-button w-full" type="submit" disabled={loading}>
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>

        {mensaje ? <p className="mt-3 text-sm text-[var(--red)]">{mensaje}</p> : null}
      </section>
    </main>
  );
}

function InicioView({
  proyectos,
  tareas,
  todasLasTareas,
  onSeleccionarTarea,
  onVista
}: {
  proyectos: ProyectoConProgreso[];
  tareas: TareaConMetricas[];
  todasLasTareas: TareaConMetricas[];
  onSeleccionarTarea: (taskId: string) => void;
  onVista: (vista: VistaApp) => void;
}) {
  const completadas = todasLasTareas.filter((tarea) => tarea.status === "done").length;
  const progreso =
    todasLasTareas.length === 0 ? 0 : Math.round((completadas / todasLasTareas.length) * 100);
  const enCurso = todasLasTareas.filter((tarea) => tarea.status === "in_progress").length;
  const pausadas = todasLasTareas.filter((tarea) => tarea.status === "paused").length;

  return (
    <div className="space-y-6">
      <section className="progress-panel">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--accent-soft)]">
            Progreso general
          </span>
          <span className="font-mono text-xs text-[var(--accent)]">{progreso}%</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--track)]">
          <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${progreso}%` }} />
        </div>
        <div className="mt-4 flex flex-wrap gap-5 text-sm text-[var(--muted)]">
          <Metric value={enCurso} label="en curso" />
          <Metric value={pausadas} label="en pausa" />
          <Metric value={completadas} label="hechas" />
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        {proyectos.slice(0, 3).map((proyecto) => (
          <button
            key={proyecto.id}
            className="project-card text-left"
            type="button"
            onClick={() => onVista("proyectos")}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className={`project-dot project-${proyecto.color}`} />
                <span className="truncate text-sm font-semibold">{proyecto.name}</span>
              </div>
              <span className="font-mono text-[11px] text-[var(--accent)]">
                {proyecto.progress.porcentaje}%
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--track)]">
              <div
                className={`h-full project-bg-${proyecto.color}`}
                style={{ width: `${proyecto.progress.porcentaje}%` }}
              />
            </div>
            <p className="mt-3 font-mono text-[11px] text-[var(--muted)]">
              {proyecto.progress.completadas}/{proyecto.progress.total} tareas
            </p>
          </button>
        ))}
      </section>

      <TaskList
        title="Tareas activas"
        tasks={tareas.filter((tarea) => tarea.status !== "done").slice(0, 8)}
        onSeleccionarTarea={onSeleccionarTarea}
      />
    </div>
  );
}

function ProyectosView({
  proyectos,
  tareas,
  archivos,
  selectedProjectId,
  onNuevoProyecto,
  onEliminarProyecto,
  onAlternarArchivo,
  onSeleccionarProyecto,
  onGuardarArchivos,
  onEliminarArchivo,
  onFiltrarProyecto
}: {
  proyectos: ProyectoConProgreso[];
  tareas: TareaConMetricas[];
  archivos: ArchivoProyecto[];
  selectedProjectId: string;
  onNuevoProyecto: () => void;
  onEliminarProyecto: (projectId: string) => void;
  onAlternarArchivo: (projectId: string) => void;
  onSeleccionarProyecto: (projectId: string) => void;
  onGuardarArchivos: (projectId: string, files: FileList | File[]) => void;
  onEliminarArchivo: (fileId: string) => void;
  onFiltrarProyecto: (projectId: string) => void;
}) {
  const selectedProject = proyectos.find((proyecto) => proyecto.id === selectedProjectId) ?? proyectos[0];
  const archivosProyecto = selectedProject
    ? archivos
        .filter((archivo) => archivo.projectId === selectedProject.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-[var(--muted)]">{proyectos.length} proyectos creados</p>
        <button className="secondary-button" type="button" onClick={onNuevoProyecto}>
          <Plus size={17} />
          <span>Proyecto</span>
        </button>
      </div>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {proyectos.map((proyecto) => {
          const tareasProyecto = tareas.filter((tarea) => tarea.projectId === proyecto.id);
          const archivosProyectoCount = archivos.filter(
            (archivo) => archivo.projectId === proyecto.id
          ).length;
          return (
            <article
              key={proyecto.id}
              className={`project-card ${selectedProject?.id === proyecto.id ? "project-card-selected" : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  className="min-w-0 flex-1 text-left"
                  type="button"
                  onClick={() => onSeleccionarProyecto(proyecto.id)}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`project-dot project-${proyecto.color}`} />
                    <h2 className="truncate text-base font-semibold">{proyecto.name}</h2>
                  </div>
                  <p className="mt-2 font-mono text-[11px] text-[var(--muted)]">
                    {proyecto.progress.completadas}/{proyecto.progress.total} tareas ·{" "}
                    {archivosProyectoCount} archivos
                  </p>
                </button>
                <span className="font-mono text-[11px] text-[var(--accent)]">
                  {proyecto.progress.porcentaje}%
                </span>
              </div>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--track)]">
                <div
                  className={`h-full project-bg-${proyecto.color}`}
                  style={{ width: `${proyecto.progress.porcentaje}%` }}
                />
              </div>
              <div className="mt-4 flex flex-wrap gap-2 font-mono text-[10px] text-[var(--muted)]">
                {(["pending", "in_progress", "paused", "done"] as EstadoTarea[]).map((status) => (
                  <span key={status} className="mini-pill">
                    <span className={`status-dot status-${status}`} />
                    {tareasProyecto.filter((tarea) => tarea.status === status).length}
                  </span>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  className="icon-text-button"
                  type="button"
                  onClick={() => onFiltrarProyecto(proyecto.id)}
                >
                  <ListChecks size={15} />
                  Tareas
                </button>
                <button
                  className="icon-text-button"
                  type="button"
                  onClick={() => onAlternarArchivo(proyecto.id)}
                >
                  <Archive size={15} />
                  {proyecto.archived ? "Activar" : "Archivar"}
                </button>
                <button
                  className="icon-text-button danger"
                  type="button"
                  onClick={() => onEliminarProyecto(proyecto.id)}
                >
                  <Trash2 size={15} />
                  Eliminar
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {selectedProject ? (
        <section className="project-files-panel">
          <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--weak)]">
                Espacio del proyecto
              </p>
              <h2 className="mt-1 text-lg font-semibold">{selectedProject.name}</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Guarda imagenes, Excel, PDFs, scripts `.py`, notas o cualquier archivo de apoyo.
              </p>
            </div>
            <label className="primary-button file-upload-button">
              <Upload size={17} />
              <span>Subir archivos</span>
              <input
                hidden
                multiple
                type="file"
                onChange={(event) => {
                  if (event.target.files?.length) {
                    onGuardarArchivos(selectedProject.id, event.target.files);
                    event.target.value = "";
                  }
                }}
              />
            </label>
          </div>

          {archivosProyecto.length === 0 ? (
            <div className="empty-files">
              <FileText size={22} />
              <p>No hay archivos guardados todavia.</p>
            </div>
          ) : (
            <div className="files-grid">
              {archivosProyecto.map((archivo) => (
                <ProjectFileCard
                  key={archivo.id}
                  archivo={archivo}
                  onEliminarArchivo={onEliminarArchivo}
                />
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}

function ProjectFileCard({
  archivo,
  onEliminarArchivo
}: {
  archivo: ArchivoProyecto;
  onEliminarArchivo: (fileId: string) => void;
}) {
  const esImagen = archivo.type.startsWith("image/");
  const puedePrevisualizarTexto = Boolean(archivo.textPreview);

  return (
    <article className="file-card">
      <div className="file-preview">
        {esImagen ? (
          <img src={archivo.dataUrl} alt={archivo.name} />
        ) : puedePrevisualizarTexto ? (
          <pre>{archivo.textPreview}</pre>
        ) : (
          <div className="file-icon-preview">
            <FileText size={28} />
            <span>{extensionArchivo(archivo.name)}</span>
          </div>
        )}
      </div>

      <div className="mt-3 min-w-0">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold">{archivo.name}</h3>
            <p className="mt-1 font-mono text-[10px] text-[var(--muted)]">
              {formatearBytes(archivo.size)} · {new Date(archivo.createdAt).toLocaleDateString("es-ES")}
            </p>
          </div>
          <span className="file-kind">
            {esImagen ? <ImageIcon size={14} /> : <FileText size={14} />}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <a className="icon-text-button" href={archivo.dataUrl} download={archivo.name}>
            <Download size={15} />
            Descargar
          </a>
          {esImagen || puedePrevisualizarTexto ? (
            <a className="icon-text-button" href={archivo.dataUrl} target="_blank" rel="noreferrer">
              <Eye size={15} />
              Abrir
            </a>
          ) : null}
          <button
            className="icon-text-button danger"
            type="button"
            onClick={() => onEliminarArchivo(archivo.id)}
          >
            <Trash2 size={15} />
            Eliminar
          </button>
        </div>
      </div>
    </article>
  );
}

function TareasView({
  proyectos,
  tareas,
  filtroEstado,
  filtroProyecto,
  onFiltroEstado,
  onFiltroProyecto,
  onSeleccionarTarea,
  onCambiarEstado,
  onEliminarTarea
}: {
  proyectos: Proyecto[];
  tareas: TareaConMetricas[];
  filtroEstado: FiltroEstado;
  filtroProyecto: FiltroProyecto;
  onFiltroEstado: (filtro: FiltroEstado) => void;
  onFiltroProyecto: (filtro: FiltroProyecto) => void;
  onSeleccionarTarea: (taskId: string) => void;
  onCambiarEstado: (taskId: string, status: EstadoTarea) => void;
  onEliminarTarea: (taskId: string) => void;
}) {
  return (
    <div className="space-y-5">
      <div className="filters-row">
        <SegmentedControl
          value={filtroEstado}
          options={[
            ["all", "Todas"],
            ["pending", "Pend."],
            ["in_progress", "En curso"],
            ["paused", "Pausa"],
            ["done", "Hechas"]
          ]}
          onChange={(value) => onFiltroEstado(value as FiltroEstado)}
        />
        <label className="select-box">
          <Folder size={15} />
          <select
            value={filtroProyecto}
            onChange={(event) => onFiltroProyecto(event.target.value)}
          >
            <option value="all">Todos los proyectos</option>
            {proyectos.map((proyecto) => (
              <option key={proyecto.id} value={proyecto.id}>
                {proyecto.name}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
      </div>

      <div className="dense-table">
        <div className="dense-table-head">
          <span>Tarea</span>
          <span>Estado</span>
          <span>Prioridad</span>
          <span>Vence</span>
          <span />
        </div>
        {tareas.map((tarea) => (
          <article key={tarea.id} className="dense-row">
            <button
              className="min-w-0 text-left"
              type="button"
              onClick={() => onSeleccionarTarea(tarea.id)}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className={`status-dot status-${tarea.status}`} />
                <span className="truncate text-sm font-semibold">{tarea.title}</span>
              </div>
              <p className="mt-1 truncate font-mono text-[10px] text-[var(--muted)]">
                {tarea.tags.map((tag) => `#${tag}`).join(" ")} · {tarea.subtaskDone}/
                {tarea.subtaskTotal} subt.
              </p>
            </button>
            <select
              className="inline-select"
              value={tarea.status}
              onChange={(event) => onCambiarEstado(tarea.id, event.target.value as EstadoTarea)}
            >
              {Object.entries(estadoLabels).map(([status, label]) => (
                <option key={status} value={status}>
                  {label}
                </option>
              ))}
            </select>
            <span className="font-mono text-[11px] text-[var(--secondary)]">
              {prioridadLabels[tarea.priority]}
            </span>
            <span className="font-mono text-[11px] text-[var(--due)]">
              {tarea.dueDate ?? "Sin fecha"}
            </span>
            <button className="icon-button danger" type="button" onClick={() => onEliminarTarea(tarea.id)}>
              <Trash2 size={15} />
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

function KanbanView({
  tareas,
  draggedTaskId,
  onDragStart,
  onMoverTarea,
  onSeleccionarTarea
}: {
  tareas: TareaConMetricas[];
  draggedTaskId: string | null;
  onDragStart: (taskId: string | null) => void;
  onMoverTarea: (taskId: string, status: EstadoTarea, beforeTaskId?: string) => void;
  onSeleccionarTarea: (taskId: string) => void;
}) {
  return (
    <section className="kanban-grid">
      {(["pending", "in_progress", "paused", "done"] as EstadoTarea[]).map((status) => {
        const tareasColumna = tareas
          .filter((tarea) => tarea.status === status)
          .sort((a, b) => a.position - b.position);

        return (
          <div
            key={status}
            className={`kanban-column ${status === "in_progress" ? "kanban-column-active" : ""}`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              if (draggedTaskId) onMoverTarea(draggedTaskId, status);
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <span className={`status-dot status-${status}`} />
                {estadoLabels[status]}
              </h2>
              <span className="font-mono text-[11px] text-[var(--muted)]">
                {tareasColumna.length}
              </span>
            </div>

            <div className="space-y-3">
              {tareasColumna.map((tarea) => (
                <article
                  key={tarea.id}
                  className="kanban-card"
                  draggable
                  onDragStart={() => onDragStart(tarea.id)}
                  onDragEnd={() => onDragStart(null)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.stopPropagation();
                    if (draggedTaskId) onMoverTarea(draggedTaskId, status, tarea.id);
                  }}
                >
                  <button
                    className="block w-full text-left"
                    type="button"
                    onClick={() => onSeleccionarTarea(tarea.id)}
                  >
                    <span className={`priority-bar priority-${tarea.priority}`} />
                    <h3 className="mt-2 text-sm font-semibold">{tarea.title}</h3>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {tarea.tags.map((tag) => (
                        <span key={tag} className="tag-chip">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <p className="mt-3 font-mono text-[10px] text-[var(--muted)]">
                      {tarea.subtaskDone}/{tarea.subtaskTotal} · {tarea.dueDate ?? "sin fecha"}
                    </p>
                  </button>
                </article>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function AjustesView({
  ajustes,
  inputImportacionRef,
  onActualizarAjustes,
  onExportar,
  onImportar,
  onReset
}: {
  ajustes: AjustesApp;
  inputImportacionRef: React.RefObject<HTMLInputElement | null>;
  onActualizarAjustes: (patch: Partial<AjustesApp>) => void;
  onExportar: () => void;
  onImportar: (file: File) => void;
  onReset: () => void;
}) {
  return (
    <div className="settings-grid">
      <section className="settings-panel">
        <div className="flex items-center gap-2">
          <Palette size={18} />
          <h2 className="text-base font-semibold">Apariencia</h2>
        </div>

        <SettingBlock label="Tema">
          <SegmentedControl
            value={ajustes.theme}
            options={[
              ["dark", "Oscuro"],
              ["light", "Claro"],
              ["system", "Sistema"]
            ]}
            onChange={(value) => onActualizarAjustes({ theme: value as TemaApp })}
          />
        </SettingBlock>

        <SettingBlock label="Densidad">
          <SegmentedControl
            value={ajustes.density}
            options={[
              ["compacta", "Compacta"],
              ["comoda", "Comoda"]
            ]}
            onChange={(value) => onActualizarAjustes({ density: value as DensidadApp })}
          />
        </SettingBlock>

        <SettingBlock label="Acento">
          <div className="flex flex-wrap gap-2">
            {(["lime", "blue", "violet"] as AcentoApp[]).map((accent) => (
              <button
                key={accent}
                className={`accent-button accent-${accent} ${ajustes.accent === accent ? "accent-active" : ""}`}
                type="button"
                onClick={() => onActualizarAjustes({ accent })}
              />
            ))}
          </div>
        </SettingBlock>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={ajustes.showCompleted}
            onChange={(event) => onActualizarAjustes({ showCompleted: event.target.checked })}
          />
          <span>Mostrar tareas completadas</span>
        </label>
      </section>

      <section className="settings-panel">
        <div className="flex items-center gap-2">
          <Download size={18} />
          <h2 className="text-base font-semibold">Datos</h2>
        </div>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          Exporta un JSON portable para usarlo en otra instalacion. La importacion reemplaza
          proyectos, tareas, subtareas y comentarios.
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button className="secondary-button" type="button" onClick={onExportar}>
            <Download size={17} />
            <span>Exportar</span>
          </button>
          <button
            className="secondary-button"
            type="button"
            onClick={() => inputImportacionRef.current?.click()}
          >
            <Upload size={17} />
            <span>Importar</span>
          </button>
          <button className="secondary-button danger" type="button" onClick={onReset}>
            <RotateCcw size={17} />
            <span>Restaurar demo</span>
          </button>
        </div>

        <input
          ref={inputImportacionRef}
          hidden
          type="file"
          accept="application/json"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onImportar(file);
          }}
        />
      </section>
    </div>
  );
}

function TaskDetail({
  task,
  projects,
  subtasks,
  comments,
  onUpdateTask,
  onChangeStatus,
  onCreateSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onCreateComment,
  onDeleteTask
}: {
  task: TareaConMetricas | null;
  projects: Proyecto[];
  subtasks: ReturnType<typeof cargarEstado>["subtasks"];
  comments: ReturnType<typeof cargarEstado>["comments"];
  onUpdateTask: (taskId: string, patch: Partial<Tarea>) => void;
  onChangeStatus: (taskId: string, status: EstadoTarea) => void;
  onCreateSubtask: (taskId: string, title: string) => void;
  onToggleSubtask: (subtaskId: string) => void;
  onDeleteSubtask: (subtaskId: string) => void;
  onCreateComment: (taskId: string, body: string) => void;
  onDeleteTask: (taskId: string) => void;
}) {
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [commentBody, setCommentBody] = useState("");

  useEffect(() => {
    setSubtaskTitle("");
    setCommentBody("");
  }, [task?.id]);

  if (!task) {
    return (
      <aside className="hidden border-l border-[var(--border)] bg-[var(--panel)] px-5 py-6 lg:block">
        <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--weak)]">
          Detalle
        </p>
        <p className="mt-4 text-sm text-[var(--muted)]">Selecciona una tarea para editarla.</p>
      </aside>
    );
  }

  return (
    <aside className="task-detail">
      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--weak)]">
        Detalle seleccionado
      </p>

      <div className="mt-4 space-y-4">
        <input
          className="title-input"
          value={task.title}
          onChange={(event) => onUpdateTask(task.id, { title: event.target.value })}
        />

        <textarea
          className="text-area"
          value={task.description ?? ""}
          placeholder="Descripcion"
          onChange={(event) => onUpdateTask(task.id, { description: event.target.value })}
        />

        <div className="grid grid-cols-2 gap-3">
          <label className="field-card">
            <span>Estado</span>
            <select
              value={task.status}
              onChange={(event) => onChangeStatus(task.id, event.target.value as EstadoTarea)}
            >
              {Object.entries(estadoLabels).map(([status, label]) => (
                <option key={status} value={status}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="field-card">
            <span>Prioridad</span>
            <select
              value={task.priority}
              onChange={(event) =>
                onUpdateTask(task.id, { priority: event.target.value as PrioridadTarea })
              }
            >
              {Object.entries(prioridadLabels).map(([priority, label]) => (
                <option key={priority} value={priority}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="field-card">
            <span>Proyecto</span>
            <select
              value={task.projectId}
              onChange={(event) => onUpdateTask(task.id, { projectId: event.target.value })}
            >
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field-card">
            <span>Vence</span>
            <input
              type="date"
              value={task.dueDate ?? ""}
              onChange={(event) => onUpdateTask(task.id, { dueDate: event.target.value || null })}
            />
          </label>
        </div>

        <label className="field-card">
          <span>Tags</span>
          <input
            value={task.tags.join(", ")}
            onChange={(event) =>
              onUpdateTask(task.id, {
                tags: event.target.value
                  .split(",")
                  .map((tag) => tag.trim())
                  .filter(Boolean)
              })
            }
          />
        </label>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Subtareas</h2>
            <span className="font-mono text-[11px] text-[var(--muted)]">
              {task.subtaskDone}/{task.subtaskTotal}
            </span>
          </div>

          <div className="space-y-1">
            {subtasks.map((subtask) => (
              <div key={subtask.id} className="subtask-row">
                <button
                  className={`check-button ${subtask.done ? "check-button-active" : ""}`}
                  type="button"
                  onClick={() => onToggleSubtask(subtask.id)}
                >
                  {subtask.done ? <Check size={13} strokeWidth={2.4} /> : null}
                </button>
                <span className={subtask.done ? "line-through opacity-65" : ""}>
                  {subtask.title}
                </span>
                <button
                  className="ml-auto text-[var(--weak)] hover:text-[var(--red)]"
                  type="button"
                  onClick={() => onDeleteSubtask(subtask.id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <form
            className="mt-3 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const title = subtaskTitle.trim();
              if (!title) return;
              onCreateSubtask(task.id, title);
              setSubtaskTitle("");
            }}
          >
            <input
              className="form-input"
              value={subtaskTitle}
              onChange={(event) => setSubtaskTitle(event.target.value)}
              placeholder="Nueva subtarea"
            />
            <button className="icon-button" type="submit">
              <Plus size={16} />
            </button>
          </form>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold">Comentarios</h2>
          <div className="space-y-2">
            {comments.map((comment) => (
              <div key={comment.id} className="comment-bubble">
                <div className="avatar">A</div>
                <div>
                  <p className="text-sm leading-5">{comment.body}</p>
                  <p className="mt-1 font-mono text-[10px] text-[var(--weak)]">
                    {new Date(comment.createdAt).toLocaleString("es-ES")}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <form
            className="mt-3 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const body = commentBody.trim();
              if (!body) return;
              onCreateComment(task.id, body);
              setCommentBody("");
            }}
          >
            <input
              className="form-input"
              value={commentBody}
              onChange={(event) => setCommentBody(event.target.value)}
              placeholder="Añadir comentario"
            />
            <button className="icon-button accent" type="submit">
              <Send size={15} />
            </button>
          </form>
        </section>

        <button className="secondary-button danger w-full justify-center" type="button" onClick={() => onDeleteTask(task.id)}>
          <Trash2 size={16} />
          <span>Eliminar tarea</span>
        </button>
      </div>
    </aside>
  );
}

function TaskList({
  title,
  tasks,
  onSeleccionarTarea
}: {
  title: string;
  tasks: TareaConMetricas[];
  onSeleccionarTarea: (taskId: string) => void;
}) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="font-mono text-[11px] text-[var(--weak)]">{tasks.length} total</span>
      </div>
      <div className="divide-y divide-[var(--border-soft)]">
        {tasks.map((tarea) => (
          <TaskRow key={tarea.id} tarea={tarea} onSeleccionarTarea={onSeleccionarTarea} />
        ))}
      </div>
    </section>
  );
}

function TaskRow({
  tarea,
  onSeleccionarTarea
}: {
  tarea: TareaConMetricas;
  onSeleccionarTarea: (taskId: string) => void;
}) {
  return (
    <button className="task-row" type="button" onClick={() => onSeleccionarTarea(tarea.id)}>
      <span className={`status-dot status-${tarea.status}`} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`priority-bar priority-${tarea.priority}`} />
          <h3 className={`truncate text-sm font-medium ${tarea.status === "done" ? "line-through opacity-60" : ""}`}>
            {tarea.title}
          </h3>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[var(--muted)]">
          <span>{estadoLabels[tarea.status]}</span>
          <span>{prioridadLabels[tarea.priority]}</span>
          {tarea.dueDate ? <span className="text-[var(--due)]">{tarea.dueDate}</span> : null}
          <span>
            {tarea.subtaskDone}/{tarea.subtaskTotal}
          </span>
          {tarea.commentCount > 0 ? <span>{tarea.commentCount} comentarios</span> : null}
        </div>
      </div>
    </button>
  );
}

function MobileNav({ vista, onVista }: { vista: VistaApp; onVista: (vista: VistaApp) => void }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-20 flex h-[74px] items-start justify-around border-t border-[var(--border)] bg-[var(--panel-soft)] px-2 pt-3 backdrop-blur-xl lg:hidden">
      {vistas.map((item) => (
        <button
          key={item.id}
          className={`flex min-w-0 flex-1 flex-col items-center gap-1 font-mono text-[9.5px] ${
            vista === item.id ? "text-[var(--accent)]" : "text-[var(--inactive)]"
          }`}
          type="button"
          onClick={() => onVista(item.id)}
        >
          {item.icon}
          <span className="truncate">{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

function Metric({ value, label }: { value: number; label: string }) {
  return (
    <span>
      <strong className="text-lg text-[var(--text)]">{value}</strong>
      <span className="ml-1.5 text-[11px]">{label}</span>
    </span>
  );
}

function TaskModal({
  projects,
  onClose,
  onCreate
}: {
  projects: Proyecto[];
  onClose: () => void;
  onCreate: (data: {
    title: string;
    projectId: string;
    priority: PrioridadTarea;
    dueDate: string;
    tags: string[];
  }) => void;
}) {
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [priority, setPriority] = useState<PrioridadTarea>("medium");
  const [dueDate, setDueDate] = useState("");
  const [tags, setTags] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !projectId) return;

    onCreate({
      title: title.trim(),
      projectId,
      priority,
      dueDate,
      tags: tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
    });
  }

  return (
    <Modal title="Nueva tarea" onClose={onClose}>
      <form className="space-y-3" onSubmit={handleSubmit}>
        <input
          className="form-input"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Titulo de la tarea"
          autoFocus
        />
        <select
          className="form-input"
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
        >
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
        <select
          className="form-input"
          value={priority}
          onChange={(event) => setPriority(event.target.value as PrioridadTarea)}
        >
          {Object.entries(prioridadLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          className="form-input"
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />
        <input
          className="form-input"
          value={tags}
          onChange={(event) => setTags(event.target.value)}
          placeholder="Tags separados por coma"
        />
        <div className="flex justify-end gap-2 pt-2">
          <button className="secondary-button" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" type="submit">
            Crear
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ProjectModal({
  onClose,
  onCreate
}: {
  onClose: () => void;
  onCreate: (nombre: string, color: ColorProyecto) => void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState<ColorProyecto>("lime");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), color);
  }

  return (
    <Modal title="Nuevo proyecto" onClose={onClose}>
      <form className="space-y-3" onSubmit={handleSubmit}>
        <input
          className="form-input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Nombre del proyecto"
          autoFocus
        />
        <div className="flex flex-wrap gap-2">
          {coloresProyectoDisponibles.map((item) => (
            <button
              key={item}
              className={`color-button project-${item} ${color === item ? "color-button-active" : ""}`}
              type="button"
              onClick={() => setColor(item)}
              aria-label={colorLabels[item]}
            />
          ))}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button className="secondary-button" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" type="submit">
            Crear
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Modal({
  title,
  children,
  onClose
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal-panel" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button className="icon-button" type="button" onClick={onClose}>
            ×
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function ConfirmDialog({
  confirmacion,
  onCancel,
  onConfirm
}: {
  confirmacion: Confirmacion;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onCancel}>
      <section
        className="modal-panel confirm-panel"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="confirm-icon">
          <AlertTriangle size={22} />
        </div>
        <h2 id="confirm-title" className="mt-4 text-lg font-bold">
          {confirmacion.title}
        </h2>
        <p id="confirm-message" className="mt-2 text-sm leading-6 text-[var(--muted)]">
          {confirmacion.message}
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="secondary-button justify-center" type="button" onClick={onCancel}>
            Cancelar
          </button>
          <button className="danger-button" type="button" onClick={onConfirm} autoFocus>
            <Trash2 size={16} />
            <span>{confirmacion.confirmLabel}</span>
          </button>
        </div>
      </section>
    </div>
  );
}

function SegmentedControl({
  value,
  options,
  onChange
}: {
  value: string;
  options: Array<[string, string]>;
  onChange: (value: string) => void;
}) {
  return (
    <div className="segmented-control">
      {options.map(([optionValue, label]) => (
        <button
          key={optionValue}
          className={value === optionValue ? "segmented-active" : ""}
          type="button"
          onClick={() => onChange(optionValue)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function SettingBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-5">
      <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--weak)]">
        {label}
      </p>
      {children}
    </div>
  );
}

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timeoutId);
  }, [delayMs, value]);

  return debounced;
}

function leerArchivoComoDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function leerArchivoComoTexto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

async function leerPreviewTexto(file: File) {
  if (!esArchivoTexto(file) || file.size > 220_000) return null;

  try {
    const texto = await leerArchivoComoTexto(file);
    return texto.slice(0, 3200);
  } catch {
    return null;
  }
}

function esArchivoTexto(file: File) {
  if (file.type.startsWith("text/")) return true;
  return /\.(py|js|ts|tsx|jsx|json|md|txt|csv|yml|yaml|env|ini|sql|html|css)$/i.test(file.name);
}

function tipoPorExtension(name: string) {
  const extension = extensionArchivo(name).toLowerCase();
  const tipos: Record<string, string> = {
    py: "text/x-python",
    js: "text/javascript",
    ts: "text/typescript",
    json: "application/json",
    md: "text/markdown",
    csv: "text/csv",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    xls: "application/vnd.ms-excel",
    pdf: "application/pdf"
  };

  return tipos[extension] ?? "application/octet-stream";
}

function extensionArchivo(name: string) {
  const partes = name.split(".");
  return partes.length > 1 ? partes.at(-1) ?? "file" : "file";
}

function formatearBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
