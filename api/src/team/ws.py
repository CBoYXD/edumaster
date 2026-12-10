"""Battle WebSocket endpoint: origin check, session verification per command, and dispatch to the hub.

Identity comes only from the signed-in session cookie. A command is accepted only while that session is still
live; a logged-out or expired session closes the socket, and the seat falls into the reconnect grace.
"""

import logging

from fastapi import APIRouter, WebSocket
from starlette.websockets import WebSocketDisconnect

from src.auth.service import SESSION_COOKIE
from src.config import get_settings
from src.team.hub import WS_POLICY_VIOLATION, WS_TRY_AGAIN, Account, Connection, Hub
from src.team.protocol import Hello, ProtocolError, parse_client_message

WS_MESSAGE_TOO_BIG = 1009

logger = logging.getLogger(__name__)
router = APIRouter()


def origin_allowed(origin: str | None, host: str | None, allowed: list[str]) -> bool:
    """Browsers always send Origin for WebSockets. Accept the request's own host or a configured origin."""
    if not origin:
        return False
    normalized = origin.rstrip('/')
    if allowed and normalized in allowed:
        return True
    if not host:
        return False
    netloc = normalized.split('://', 1)[-1]
    return netloc.lower() == host.lower()


async def _account_or_none(hub: Hub, conn: Connection) -> tuple[bool, Account | None]:
    """(lookup ok, account). A storage failure fails closed for this command only; the socket stays open."""
    try:
        return True, await hub.account(conn.token)
    except Exception:
        logger.exception('Session lookup failed for a battle command')
        await conn.error('internal', 'Внутрішня помилка сервера. Спробуйте ще раз.')
        return False, None


async def _dispatch(hub: Hub, conn: Connection, command: object) -> bool:
    """Returns False when the socket must close."""
    if isinstance(command, Hello):
        ok, account = await _account_or_none(hub, conn)
        if not ok:
            # The session could not be verified, so the seat cannot be restored on this socket. Close with a
            # retryable code: the client reconnects with backoff and says hello again.
            await conn.close(WS_TRY_AGAIN)
            return False
        if account is None:
            await conn.error('auth_required', 'Потрібен вхід в акаунт, щоб грати онлайн.')
            await conn.close(WS_POLICY_VIOLATION)
            return False
        await hub.hello(conn, account)
        return True
    if conn.user_id is None:
        await conn.error('hello_required', 'Спершу привітайтеся з сервером.')
        return True
    ok, account = await _account_or_none(hub, conn)
    if not ok:
        return True
    if account is None or account.user_id != conn.user_id:
        await conn.error('session_ended', 'Сесію завершено. Увійдіть знову.')
        await conn.close(WS_POLICY_VIOLATION)
        return False
    await hub.handle(conn, account, command)  # type: ignore[arg-type]
    return not conn.closed


@router.websocket('/ws/team')
async def team_socket(ws: WebSocket) -> None:
    if not origin_allowed(ws.headers.get('origin'), ws.headers.get('host'), get_settings().origins):
        await ws.close(code=WS_POLICY_VIOLATION)
        return

    await ws.accept()
    hub: Hub = ws.app.state.hub
    conn = Connection(ws, ws.cookies.get(SESSION_COOKIE))
    try:
        while True:
            message = await ws.receive()
            if message['type'] == 'websocket.disconnect':
                break
            raw = message.get('text')
            if not isinstance(raw, str):
                await conn.error('bad_request', 'Некоректне повідомлення.')
                continue
            try:
                command = parse_client_message(raw)
            except ProtocolError as error:
                await conn.error(error.code, error.message)
                if error.code == 'message_too_large':
                    await conn.close(WS_MESSAGE_TOO_BIG)
                    break
                continue
            if not await _dispatch(hub, conn, command):
                break
    except WebSocketDisconnect:
        pass
    finally:
        await hub.close(conn)
