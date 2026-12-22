import { ActionIcon, AppShell, Badge, Breadcrumbs, Button, FileButton, Group, Menu, Modal, SegmentedControl, Table, Text, TextInput, Anchor, Stack, Tooltip } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconCopy, IconFile, IconFolder, IconFolderPlus, IconPencil, IconSettings, IconTrash, IconUpload, IconWallet } from '@tabler/icons-react';
import { useWallet } from '@solana/wallet-adapter-react';
import { useCallback, useEffect, useState } from 'react';
import { api, type Nodo, type Resumen } from './api.ts';
import { estimarWinc, sha256Hex, subirAAr } from './ario.ts';

const MAX = 5 * 1024 * 1024;
const mb = (b: number) => (b / 1024 / 1024).toFixed(2) + ' MB';
function Texto({ etiqueta, previo, alEnviar }: { etiqueta: string; previo: string; alEnviar: (v: string) => void }) {
  const [v, setV] = useState(previo);
  const enviar = () => { if (v.trim()) { modals.closeAll(); alEnviar(v.trim()); } };
  return (
    <Stack>
      <TextInput data-autofocus label={etiqueta} value={v} onChange={(e) => setV(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && enviar()} />
      <Button onClick={enviar}>Aceptar</Button>
    </Stack>
  );
}
const fallo = (e: unknown) => notifications.show({ color: 'red', message: e instanceof Error ? e.message : String(e) });

function Billetera() {
  const { wallets, wallet, publicKey, select, connect, disconnect } = useWallet();
  useEffect(() => { if (wallet && !publicKey) connect().catch(() => {}); }, [wallet, publicKey, connect]);
  if (publicKey) {
    const a = publicKey.toBase58();
    return <Button variant="light" leftSection={<IconWallet size={16} />} onClick={() => disconnect()}>{a.slice(0, 4)}…{a.slice(-4)} (desconectar)</Button>;
  }
  return (
    <Menu>
      <Menu.Target><Button leftSection={<IconWallet size={16} />}>Conectar billetera Solana</Button></Menu.Target>
      <Menu.Dropdown>
        {wallets.length === 0 && <Menu.Item disabled>No se detectó ninguna billetera</Menu.Item>}
        {wallets.map((w) => <Menu.Item key={w.adapter.name} onClick={() => select(w.adapter.name)}>{w.adapter.name}</Menu.Item>)}
      </Menu.Dropdown>
    </Menu>
  );
}

function AjustesGithub({ abierto, cerrar }: { abierto: boolean; cerrar: () => void }) {
  const [v, setV] = useState({ owner: '', repo: '', branch: 'main', token: '' });
  const [conf, setConf] = useState(false);
  useEffect(() => { if (abierto) api.githubConfig().then((c) => { setConf(c.configurado); if (c.configurado) setV((x) => ({ ...x, owner: c.owner!, repo: c.repo!, branch: c.branch! })); }); }, [abierto]);
  const campo = (k: keyof typeof v, etiqueta: string, tipo = 'text') => <TextInput label={etiqueta} type={tipo} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.currentTarget.value })} />;
  return (
    <Modal opened={abierto} onClose={cerrar} title="GitHub (repo público de un solo repositorio)">
      <Stack>
        <Text size="sm">Crea el repo a mano y un token fine-grained limitado a ese repo con Contents: lectura y escritura. Se guarda solo en esta máquina (config.local.json), nunca en el navegador.</Text>
        {campo('owner', 'Usuario')}{campo('repo', 'Repositorio')}{campo('branch', 'Rama')}
        {campo('token', conf ? 'Token (vacío = conservar el actual)' : 'Token', 'password')}
        <Button onClick={() => api.guardarGithub(v).then(() => { notifications.show({ message: 'Guardado' }); setV({ ...v, token: '' }); cerrar(); }).catch(fallo)}>Guardar</Button>
      </Stack>
    </Modal>
  );
}

export function App() {
  const wallet = useWallet();
  const [nodos, setNodos] = useState<Nodo[]>([]);
  const [res, setRes] = useState<Resumen | null>(null);
  const [actual, setActual] = useState<number | null>(null);
  const [ajustes, setAjustes] = useState(false);
  const [pend, setPend] = useState<{ f: File; destino: 'ario' | 'github'; winc?: string } | null>(null);

  const cargar = useCallback(() => Promise.all([api.arbol().then(setNodos), api.resumen().then(setRes)]).catch(fallo), []);
  useEffect(() => { cargar(); }, [cargar]);

  const ruta: Nodo[] = [];
  for (let n = nodos.find((x) => x.id === actual); n; n = nodos.find((x) => x.id === n!.padreId)) ruta.unshift(n);
  const aqui = nodos.filter((n) => n.padreId === actual);

  const elegir = async (f: File | null) => {
    if (!f) return;
    if (f.size > MAX) return fallo(new Error('Máximo 5 MB por archivo'));
    const destino = wallet.publicKey ? 'ario' : 'github';
    setPend({ f, destino });
    if (destino === 'ario') estimarWinc(f.size).then((winc) => setPend((p) => p && { ...p, winc })).catch(fallo);
  };
  const cambiarDestino = (destino: 'ario' | 'github') => {
    if (!pend) return;
    setPend({ ...pend, destino });
    if (destino === 'ario' && !pend.winc) estimarWinc(pend.f.size).then((winc) => setPend((p) => p && { ...p, winc })).catch(fallo);
  };

  const confirmar = async () => {
    if (!pend) return;
    const { f, destino } = pend;
    try {
      if (destino === 'github') await api.subirGithub(f, actual);
      else {
        if (!wallet.publicKey || !wallet.signMessage) throw new Error('Conecta una billetera Solana con firma de mensajes');
        const s = await subirAAr(f, { publicKey: wallet.publicKey, signMessage: wallet.signMessage, signTransaction: wallet.signTransaction as never });
        await api.registrarAr({ padreId: actual, nombre: f.name, url: s.url, bytes: f.size, mime: s.mime, sha256: await sha256Hex(f), costoWinc: s.winc });
      }
      notifications.show({ color: 'green', message: `${f.name} subido` });
      setPend(null);
      cargar();
    } catch (e) { fallo(e); }
  };

  const pedir = (titulo: string, previo: string, alEnviar: (v: string) => void) =>
    modals.open({ title: titulo, children: <Texto etiqueta="Nombre" previo={previo} alEnviar={alEnviar} /> });
  const nueva = () => pedir('Nueva carpeta', '', (v) => api.carpeta(v, actual).then(cargar).catch(fallo));
  const renombrar = (n: Nodo) => pedir('Renombrar', n.nombre, (v) => api.editar(n.id, { nombre: v }).then(cargar).catch(fallo));
  const borrar = (n: Nodo) => {
    const aviso = n.destino === 'ario' ? ' Lo subido a Arweave seguirá existiendo y público: solo se quita del índice.' : n.tipo === 'carpeta' ? ' Se quitará todo su contenido del índice.' : '';
    modals.openConfirmModal({ title: `¿Quitar "${n.nombre}"?`, children: <Text size="sm">{aviso || 'Solo se quita del índice.'}</Text>, labels: { confirm: 'Quitar', cancel: 'Cancelar' }, confirmProps: { color: 'red' }, onConfirm: () => api.borrar(n.id).then(cargar).catch(fallo) });
  };
  const copiar = (n: Nodo) => navigator.clipboard.writeText(n.url!).then(() => notifications.show({ message: 'URL copiada' }));
  const verificar = (n: Nodo) => api.verificar(n.id).then((r) => { notifications.show({ color: r.ok ? 'green' : 'orange', message: r.ok ? `CORS correcto (${r.contentType})` : 'La URL no permite CORS desde otro origen' }); cargar(); }).catch(fallo);

  return (
    <AppShell header={{ height: 60 }} padding="md">
      <AppShell.Header p="sm">
        <Group justify="space-between">
          <Group><Text fw={700}>Perpetua</Text>
            {res && <Text size="sm" c="dimmed">{res.archivos} archivos · ar.io {mb(res.bytesAr)} · GitHub {mb(res.bytesGithub)} · costo acumulado {res.wincAcumulado} winc</Text>}
          </Group>
          <Group><ActionIcon variant="subtle" onClick={() => setAjustes(true)} aria-label="Ajustes de GitHub"><IconSettings /></ActionIcon><Billetera /></Group>
        </Group>
      </AppShell.Header>
      <AppShell.Main>
        <Group justify="space-between" mb="md">
          <Breadcrumbs>
            <Anchor onClick={() => setActual(null)}>Raíz</Anchor>
            {ruta.map((n) => <Anchor key={n.id} onClick={() => setActual(n.id)}>{n.nombre}</Anchor>)}
          </Breadcrumbs>
          <Group>
            <Button variant="default" leftSection={<IconFolderPlus size={16} />} onClick={nueva}>Nueva carpeta</Button>
            <FileButton onChange={elegir}>{(p) => <Button leftSection={<IconUpload size={16} />} {...p}>Subir archivo</Button>}</FileButton>
          </Group>
        </Group>
        <Table highlightOnHover>
          <Table.Thead><Table.Tr><Table.Th>Nombre</Table.Th><Table.Th>Destino</Table.Th><Table.Th>Tamaño</Table.Th><Table.Th>URL</Table.Th><Table.Th /></Table.Tr></Table.Thead>
          <Table.Tbody>
            {aqui.length === 0 && <Table.Tr><Table.Td colSpan={5}><Text c="dimmed">Carpeta vacía</Text></Table.Td></Table.Tr>}
            {aqui.map((n) => (
              <Table.Tr key={n.id}>
                <Table.Td>{n.tipo === 'carpeta'
                  ? <Anchor onClick={() => setActual(n.id)}><Group gap={6}><IconFolder size={16} />{n.nombre}</Group></Anchor>
                  : <Group gap={6}><IconFile size={16} />{n.nombre}</Group>}</Table.Td>
                <Table.Td>{n.destino === 'ario' ? 'ar.io' : n.destino === 'github' ? 'GitHub' : ''}</Table.Td>
                <Table.Td>{n.tipo === 'archivo' ? mb(n.bytes) : ''}</Table.Td>
                <Table.Td>{n.url && <Group gap={4}>
                  <Tooltip label="Copiar URL"><ActionIcon variant="subtle" onClick={() => copiar(n)} aria-label="Copiar URL"><IconCopy size={16} /></ActionIcon></Tooltip>
                  <Tooltip label="Verificar CORS"><Badge style={{ cursor: 'pointer' }} color={n.corsOk === null ? 'gray' : n.corsOk ? 'green' : 'orange'} onClick={() => verificar(n)} leftSection={n.corsOk ? <IconCheck size={12} /> : undefined}>{n.corsOk === null ? 'sin verificar' : n.corsOk ? 'CORS ok' : 'sin CORS'}</Badge></Tooltip>
                </Group>}</Table.Td>
                <Table.Td><Group gap={4} justify="flex-end">
                  <ActionIcon variant="subtle" onClick={() => renombrar(n)} aria-label="Renombrar"><IconPencil size={16} /></ActionIcon>
                  <ActionIcon variant="subtle" color="red" onClick={() => borrar(n)} aria-label="Quitar"><IconTrash size={16} /></ActionIcon>
                </Group></Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>

        <Modal opened={!!pend} onClose={() => setPend(null)} title="Confirmar subida">
          {pend && <Stack>
            <Text>{pend.f.name} · {mb(pend.f.size)}</Text>
            <SegmentedControl value={pend.destino} onChange={(v) => cambiarDestino(v as 'ario' | 'github')} data={[{ value: 'ario', label: 'ar.io (permanente y público)', disabled: !wallet.publicKey }, { value: 'github', label: 'GitHub' }]} />
            {pend.destino === 'ario'
              ? <Text size="sm">Costo estimado al precio de ahora: {pend.winc ?? 'calculando…'} winc (sandbox: gratis). No se podrá borrar de Arweave.</Text>
              : <Text size="sm">Sin costo. Va al repo configurado en Ajustes.</Text>}
            <Button onClick={confirmar} disabled={pend.destino === 'ario' && pend.winc === undefined}>Subir</Button>
          </Stack>}
        </Modal>
        <AjustesGithub abierto={ajustes} cerrar={() => setAjustes(false)} />
      </AppShell.Main>
    </AppShell>
  );
}
