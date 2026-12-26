"""Runs an analysis in the background, so it survives a phone locking or switching apps."""
import datetime as dt
import threading
import time
from typing import Callable, Optional


class Job:
    def __init__(self, ticker: str, work: Callable, explain: Callable[[Exception], str]):
        self.ticker, self.started = ticker, time.time()
        self.message, self.steps = "Getting the company's figures", 0
        self.result, self.error = None, None  # type: Optional[dict], Optional[str]
        self._work, self._explain = work, explain
        self._thread = threading.Thread(target=self._run, daemon=True)

    def progress(self, message: str) -> None:
        self.message, self.steps = message, self.steps + 1

    def _run(self) -> None:
        try:
            self.result = self._work(self.progress)
        except Exception as e:  # shown to the user, since nothing else would report it
            self.error = self._explain(e)

    @property
    def running(self) -> bool:
        return self._thread.is_alive()

    @property
    def elapsed(self) -> str:
        minutes, seconds = divmod(int(time.time() - self.started), 60)
        return f"{minutes}m {seconds:02d}s"


class Runner:
    """One analysis at a time, so an impatient second tap can't be billed twice."""

    def __init__(self):
        self.job: Optional[Job] = None
        self.reports: dict = {}  # finished reports by ticker, date and mode, so repeats are free
        self._spent: dict = {}
        self._lock = threading.Lock()

    def start(self, ticker: str, work: Callable, explain: Callable[[Exception], str]) -> bool:
        with self._lock:
            if self.job and self.job.running:
                return False
            self.job = Job(ticker, work, explain)
            self.job._thread.start()
            return True

    def spent_today(self) -> float:
        return self._spent.get(dt.date.today(), 0.0)

    def record(self, cost: float) -> None:
        with self._lock:
            self._spent[dt.date.today()] = self.spent_today() + cost
