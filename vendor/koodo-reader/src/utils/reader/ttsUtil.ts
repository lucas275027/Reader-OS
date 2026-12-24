import { Howl } from "howler";
import PluginModel from "../../models/Plugin";
import { getAllVoices, getFormatFromAudioPath } from "../common";
import { getTTSAudio } from "../request/reader";
import { isElectron } from "react-device-detect";
import {
  READER_CENTER_DOUBAO_ENGINE,
  READER_CENTER_DOUBAO_VOICE,
  readerCenterTtsBridge,
} from "./readerCenterTtsBridge";
import { TtsSingleFlight } from "./ttsSingleFlight";

class TTSUtil {
  static player: any;
  static audioPaths: { index: number; audioPath: string }[] = [];
  static isPaused: boolean = false;
  static pausedMidSentence: boolean = false;
  static processingIndexes: Set<number> = new Set();
  static processingTasks = new TtsSingleFlight<string | null>();

  static pruneAudioPaths(minIndex: number) {
    const retained: { index: number; audioPath: string }[] = [];
    for (const item of this.audioPaths) {
      if (item.index >= minIndex) {
        retained.push(item);
      } else if (item.audioPath.startsWith("blob:")) {
        readerCenterTtsBridge.releaseObjectUrl(item.audioPath);
      }
    }
    this.audioPaths = retained;
  }
  static async readAloud(currentIndex: number) {
    // 清理比当前 index 小 10 的已朗读缓存
    this.pruneAudioPaths(currentIndex - 10);
    let audioPath = this.audioPaths.find(
      (item) => item.index === currentIndex
    )?.audioPath;
    if (!audioPath) {
      const pendingTask = this.processingTasks.get(currentIndex);
      if (pendingTask) {
        await pendingTask;
        audioPath = this.audioPaths.find(
          (item) => item.index === currentIndex
        )?.audioPath;
      }
    }
    if (!audioPath) return "loaderror";

    return new Promise<string>((resolve) => {
      const sound = new Howl({
        src: [audioPath!],
        format: [getFormatFromAudioPath(audioPath!)],
        onloaderror: () => {
          resolve("loaderror");
        },
        onload: async () => {
          this.player.play();
          resolve("load");
        },
      });
      this.player = sound;
    });
  }

  static ensureDoubaoAudio(
    index: number,
    speed: number,
    audioNodeList: { text: string; voiceName: string; voiceEngine: string }[],
    isFirst: boolean
  ): Promise<string | null> {
    const existing = this.audioPaths.find((item) => item.index === index);
    if (existing) return Promise.resolve(existing.audioPath);
    const audioNode = audioNodeList[index];
    if (!audioNode || audioNode.voiceEngine !== READER_CENTER_DOUBAO_ENGINE) {
      return Promise.resolve(null);
    }
    return this.processingTasks.run(index, async () => {
      try {
        const audioPath = await this.getAudioPath(
          audioNode.text,
          speed,
          READER_CENTER_DOUBAO_ENGINE,
          undefined,
          READER_CENTER_DOUBAO_VOICE,
          isFirst
        );
        if (!audioPath) return null;
        const existingIndex = this.audioPaths.findIndex(
          (item) => item.index === index
        );
        const next = { index, audioPath };
        if (existingIndex >= 0) this.audioPaths[existingIndex] = next;
        else this.audioPaths.push(next);
        return audioPath;
      } catch (error) {
        console.error(`Error caching Doubao audio for index ${index}:`, error);
        return null;
      }
    });
  }

  static async cacheAudio(
    startIndex: number,
    speed: number,
    plugins: PluginModel[],
    audioNodeList: {
      text: string;
      voiceName: string;
      voiceEngine: string;
    }[],
    targetCacheCount: number,
    isFirst: boolean,
    isOfficialAIVoice: boolean
  ) {
    this.isPaused = false;

    if (audioNodeList[startIndex]?.voiceEngine === READER_CENTER_DOUBAO_ENGINE) {
      const maxCacheIndex = Math.min(
        startIndex + targetCacheCount,
        audioNodeList.length
      );
      const tasks: Promise<string | null>[] = [];
      for (let index = startIndex; index < maxCacheIndex; index++) {
        if (audioNodeList[index]?.voiceEngine !== READER_CENTER_DOUBAO_ENGINE) {
          break;
        }
        tasks.push(
          this.ensureDoubaoAudio(index, speed, audioNodeList, isFirst && index === startIndex)
        );
      }
      const results = await Promise.all(tasks);
      return results.some((item) => !item) ? "error" : undefined;
    }

    if (isOfficialAIVoice) {
      const cacheCount = Math.min(
        targetCacheCount,
        audioNodeList.length - startIndex
      );
      // 并发执行，并发数量为3，但保证添加顺序
      const CONCURRENT_LIMIT = 10;
      //删除index小于startIndex的缓存
      this.pruneAudioPaths(startIndex - 5);

      for (let i = 0; i < cacheCount; i += CONCURRENT_LIMIT) {
        const batch: any[] = [];

        for (let j = 0; j < CONCURRENT_LIMIT && i + j < cacheCount; j++) {
          const index = startIndex + i + j;
          if (index >= audioNodeList.length) break;

          // 如果已经缓存过或正在处理中，跳过
          if (
            this.audioPaths.find((item) => item.index === index) ||
            this.processingIndexes.has(index)
          ) {
            continue;
          }

          // 标记为正在处理
          this.processingIndexes.add(index);

          const audioNode = audioNodeList[index];
          let plugin = plugins.find(
            (item) => item.key === audioNode.voiceEngine
          );
          if (!plugin) {
            return "error";
          }
          let voice = (plugin.voiceList as any[]).find(
            (voice) => voice.name === audioNode.voiceName
          );
          if (!voice) {
            return "error";
          }
          // 创建异步任务
          const task = this.getAudioPath(
            audioNode.text,
            speed,
            audioNode.voiceEngine,
            plugin,
            voice,
            isFirst
          )
            .then(async (res) => {
              // 处理完成后，从处理集合中移除
              this.processingIndexes.delete(index);
              if (res) {
                return { index, audioPath: res };
              } else {
                this.isPaused = true;
                return null;
              }
            })
            .catch((error) => {
              // 出错时也要从处理集合中移除
              this.processingIndexes.delete(index);
              console.error(`Error caching audio for index ${index}:`, error);
              return null;
            });
          batch.push(task);
        }

        // 等待当前批次完成
        const batchResults = await Promise.all(batch);

        // 将结果存储到 Map 中
        for (const result of batchResults) {
          if (result) {
            if (this.audioPaths.find((item) => item.index === result.index)) {
              this.audioPaths = this.audioPaths.map((item) => {
                if (item.index === result.index) {
                  return result;
                } else {
                  return item;
                }
              });
            } else {
              this.audioPaths.push(result);
            }
          } else {
            this.isPaused = true;
            return "error";
          }
        }
      }
    } else {
      let maxCacheIndex = Math.min(
        startIndex + targetCacheCount,
        audioNodeList.length
      );
      for (let index = startIndex; index < maxCacheIndex; index++) {
        if (this.isPaused) {
          break;
        }
        // 如果已经缓存过或正在处理中，跳过
        if (
          this.audioPaths.find((item) => item.index === index) ||
          this.processingIndexes.has(index)
        ) {
          continue;
        }
        // 标记为正在处理
        this.processingIndexes.add(index);
        const audioNode = audioNodeList[index];
        const isReaderCenterDoubao =
          audioNode.voiceEngine === READER_CENTER_DOUBAO_ENGINE;
        let plugin = isReaderCenterDoubao
          ? undefined
          : plugins.find((item) => item.key === audioNode.voiceEngine);
        if (!isReaderCenterDoubao && !plugin) {
          return "error";
        }
        let voice = isReaderCenterDoubao
          ? READER_CENTER_DOUBAO_VOICE
          : (plugin!.voiceList as any[]).find(
              (voice) => voice.name === audioNode.voiceName
            );
        if (!voice) {
          return "error";
        }
        let audioPath = await this.getAudioPath(
          audioNode.text,
          speed,
          audioNode.voiceEngine,
          plugin,
          voice,
          isFirst
        );
        // 处理完成后，从处理集合中移除
        this.processingIndexes.delete(index);
        if (audioPath) {
          this.audioPaths.push({ index: index, audioPath: audioPath });
        } else {
          this.isPaused = true;
          break;
        }
      }
    }
  }
  static async pauseAudio() {
    if (this.player) {
      this.player.pause();
      this.isPaused = true;
      this.pausedMidSentence = true;
    }
  }
  static resumeAudio(): boolean {
    if (this.player && this.pausedMidSentence) {
      this.player.play();
      this.isPaused = false;
      this.pausedMidSentence = false;
      return true;
    }
    return false;
  }
  static async stopAudio() {
    readerCenterTtsBridge.cancelSession();
    if (this.player && this.player.stop) {
      this.player.stop();
    }
    this.isPaused = true;
    this.pausedMidSentence = false;
    setTimeout(() => {
      this.clearAudioPaths();
      this.processingIndexes.clear();
      this.processingTasks.clear();
    }, 1000);
  }
  static prepareDoubaoVoiceChange(currentIndex: number) {
    readerCenterTtsBridge.startNewSession();
    const retained: { index: number; audioPath: string }[] = [];
    for (const item of this.audioPaths) {
      if (item.index <= currentIndex) {
        retained.push(item);
      } else if (item.audioPath.startsWith("blob:")) {
        readerCenterTtsBridge.releaseObjectUrl(item.audioPath);
      }
    }
    this.audioPaths = retained;
    this.processingIndexes.clear();
    this.processingTasks.clear();
  }
  static prepareAudioRecovery(currentIndex: number, isReaderCenterDoubao: boolean) {
    if (isReaderCenterDoubao) {
      readerCenterTtsBridge.startNewSession();
    }
    if (this.player?.stop) this.player.stop();
    const retained: { index: number; audioPath: string }[] = [];
    for (const item of this.audioPaths) {
      if (item.index < currentIndex) {
        retained.push(item);
      } else if (item.audioPath.startsWith("blob:")) {
        readerCenterTtsBridge.releaseObjectUrl(item.audioPath);
      }
    }
    this.audioPaths = retained;
    this.processingIndexes.clear();
    this.processingTasks.clear();
    this.isPaused = true;
    this.pausedMidSentence = false;
  }

  static async clearAudioPaths() {
    readerCenterTtsBridge.cancelSession();
    for (const item of this.audioPaths) {
      if (item.audioPath.startsWith("blob:")) {
        readerCenterTtsBridge.releaseObjectUrl(item.audioPath);
      }
    }
    this.audioPaths = [];
    this.processingTasks.clear();
    if (!isElectron) return;
    window.require("electron").ipcRenderer.invoke("clear-tts");
  }
  static releaseAudioPath(audioPath: string) {
    if (audioPath.startsWith("blob:")) {
      readerCenterTtsBridge.releaseObjectUrl(audioPath);
    }
  }
  static getAudioPaths() {
    return this.audioPaths;
  }
  static async getAudioPath(
    text: string,
    speed: number,
    voiceEngine: string,
    plugin,
    voice,
    isFirst: boolean
  ) {
    if (voiceEngine === READER_CENTER_DOUBAO_ENGINE) {
      return readerCenterTtsBridge.synthesize(text, speed);
    }
    if (voiceEngine === "official-ai-voice-plugin") {
      let res = await getTTSAudio(
        text,
        voice.language,
        voice.name,
        (speed + 100) / 100,
        1.0,
        isFirst
      );
      if (res && res.data && res.data.audio_base64) {
        return res.data.audio_base64;
      }
      return "";
    } else {
      let audioPath = await window
        .require("electron")
        .ipcRenderer.invoke("generate-tts", {
          text: text,
          speed,
          plugin: plugin,
          config: voice.config,
        });
      return audioPath;
    }
  }
  static setAudioPaths() {
    for (const item of this.audioPaths) {
      if (item.audioPath.startsWith("blob:")) {
        readerCenterTtsBridge.releaseObjectUrl(item.audioPath);
      }
    }
    this.audioPaths = [];
    this.processingIndexes.clear();
    this.processingTasks.clear();
    this.pausedMidSentence = false;
    readerCenterTtsBridge.startNewSession();
  }
  static getPlayer() {
    return this.player;
  }
  static getVoiceList(plugins: PluginModel[]) {
    let voices = getAllVoices(plugins);

    return [READER_CENTER_DOUBAO_VOICE, ...voices];
  }
}
export default TTSUtil;
