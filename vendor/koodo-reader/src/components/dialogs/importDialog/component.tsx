import React from "react";
import { CloudImportPanel } from "../../../reader-ui/library/CloudImportPanel";
import { driveList } from "../../../constants/driveList";
import { Trans } from "react-i18next";
import { ImportDialogProps, ImportDialogState } from "./interface";
import _ from "underscore";
import toast from "react-hot-toast";
import { isElectron } from "react-device-detect";
import { getCloudConfig } from "../../../utils/file/common";
import SyncService from "../../../utils/storage/syncService";
import { getServerRegion, getStorageLocation, openExternalUrl, openInBrowser, showDownloadProgress, supportedFormats } from "../../../utils/common";
import { KookitConfig, SyncUtil } from "../../../assets/lib/kookit-extra-browser.min";
import { GooglePickerUtil } from "../../../utils/file/googlePicker";
declare var window: any;
type FileInfo = {
  name: string;
  size: number;
  type: string;
  modified: string;
  path: string;
};
class ImportDialog extends React.Component<ImportDialogProps, ImportDialogState> {
  googlePickerUtil: any;
  constructor(props: ImportDialogProps) {
    super(props);
    this.state = {
      isBackup: "",
      currentDrive: "",
      currentPath: "",
      currentFileList: [],
      selectedFileList: [],
      isWaitList: false
    };
  }
  handleClose = () => {
    this.props.handleImportDialog(false);
  };
  showMessage = (message: string) => {
    toast(this.props.t(message));
  };
  handleSelectSource = (event: any) => {
    if (!this.props.dataSourceList.includes(event.target.value)) {
      toast(this.props.t("Please add data source in the setting-Sync and backup first"));
      this.props.handleSetting(true);
      this.props.handleSettingMode("sync");
      return;
    }
    if (driveList.find(item => item.value === event.target.value)?.isPro && !this.props.isAuthed) {
      toast(this.props.t("Please upgrade to Pro to use this feature"));
      this.props.handleSetting(true);
      this.props.handleSettingMode("account");
      return;
    }
    if (event.target.value === "add") {
      toast(this.props.t("Please add data source in the setting-Sync and backup first"));
      this.props.handleSetting(true);
      this.props.handleSettingMode("sync");
      return;
    }
    this.setState({
      currentDrive: event.target.value
    });
  };
  listFolder = async (drive: string, path: string) => {
    this.setState({
      isWaitList: true
    });
    let fileInfoList = [];
    try {
      if (isElectron) {
        const {
          ipcRenderer
        } = window.require("electron");
        let tokenConfig = await getCloudConfig(drive);
        fileInfoList = await ipcRenderer.invoke("picker-list", {
          ...tokenConfig,
          baseFolder: "",
          service: drive,
          currentPath: path,
          storagePath: getStorageLocation()
        });
      } else {
        let pickerUtil = await SyncService.getPickerUtil(drive);
        fileInfoList = await pickerUtil.listFileInfos(path);
      }
      this.setState({
        currentFileList: fileInfoList,
        isWaitList: false
      });
    } catch (error) {
      this.setState({
        isWaitList: false,
        currentFileList: []
      });
      throw error;
    }
  };
  handleClickItem = async (item: FileInfo) => {
    const path = this.state.currentPath + "/" + item.name;
    if (item.type === "folder") {
      this.setState({
        currentPath: path
      });
      await this.listFolder(this.state.currentDrive, path);
    } else await this.handleImportBook({
      ...item,
      path
    });
  };
  handleImportBook = async (item: FileInfo) => {
    let isSupported = supportedFormats.includes("." + item.name.split(".").pop()?.toLowerCase() || "");
    if (!isSupported) {
      toast.error(this.props.t("Unsupported file format") + ": " + item.name.split(".").pop());
      throw new Error(this.props.t("Unsupported file format") + ": " + item.name);
    }
    toast.loading(this.props.t("Downloading"), {
      id: "offline-book"
    });
    let destPath = "temp/" + item.path.split("/").pop();
    let file: any = null;
    let downloadTimer: ReturnType<typeof setInterval> | undefined;
    try {
      if (isElectron) {
        const fs = window.require("fs");
        const path = window.require("path");
        const dataPath = getStorageLocation() || "";
        const {
          ipcRenderer
        } = window.require("electron");
        let tokenConfig = await getCloudConfig(this.state.currentDrive);
        if (!fs.existsSync(path.join(dataPath, "temp"))) {
          fs.mkdirSync(path.join(dataPath, "temp"), {
            recursive: true
          });
        }
        downloadTimer = showDownloadProgress(this.state.currentDrive, "picker", item.size);
        await ipcRenderer.invoke("picker-download", {
          ...tokenConfig,
          baseFolder: "",
          sourcePath: item.path.substring(1),
          destPath: destPath,
          service: this.state.currentDrive,
          storagePath: dataPath
        });
        if (downloadTimer) clearInterval(downloadTimer);
        toast.dismiss("offline-book");
        const buffer = fs.readFileSync(path.join(dataPath, destPath));
        let arraybuffer = new Uint8Array(buffer).buffer;
        let blob = new Blob([arraybuffer]);
        let fileName = path.basename(item.path);
        file = new File([blob], fileName);
        file.path = item.path;
        // Clean up the temp file after import
        fs.unlinkSync(path.join(dataPath, destPath));
      } else {
        downloadTimer = showDownloadProgress(this.state.currentDrive, "picker", item.size);
        let pickerUtil = await SyncService.getPickerUtil(this.state.currentDrive);
        let arraybuffer = await pickerUtil.remote.downloadFile(item.path.substring(1));
        if (downloadTimer) clearInterval(downloadTimer);
        toast.dismiss("offline-book");
        let blob = new Blob([arraybuffer]);
        let fileName = item.path.split("/").pop() || "file";
        file = new File([blob], fileName);
      }
      toast.dismiss("importing");
      await this.props.importBookFunc(file);
    } finally {
      if (downloadTimer) clearInterval(downloadTimer);
      toast.dismiss("offline-book");
    }
  };
  listAllFilesRecursively = async (folderName: string) => {
    toast.loading(this.props.t("Scanning folder"), {
      id: "scanning"
    });
    try {
      const allFiles = await this.getAllFilesInFolder(this.state.currentPath + "/" + folderName);

      // Filter only files (not folders) and get full paths
      const fileInfoList = allFiles.filter(file => file.type === "file");
      if (fileInfoList.length === 0) {
        toast.dismiss("scanning");
        toast(this.props.t("No files found in this folder"));
        return;
      }
      let selectedFileList = fileInfoList.filter(file => supportedFormats.includes("." + file.name.split(".").pop()?.toLowerCase() || ""));
      toast.dismiss("scanning");
      toast.success(this.props.t("Successfully scanned folder"));
      for (let i = 0; i < selectedFileList.length; i++) {
        let fileInfo = selectedFileList[i];
        await this.handleImportBook(fileInfo);
      }
    } catch (error) {
      toast.dismiss("scanning");
      toast.error("Error scanning folder" + ": " + (error instanceof Error ? error.message : String(error)));
      console.error("Error scanning folder:", error);
      throw error;
    }
  };
  getAllFilesInFolder = async (folderPath: string): Promise<FileInfo[]> => {
    let allFiles: FileInfo[] = [];
    try {
      let fileInfoList: FileInfo[] = [];
      if (isElectron) {
        const {
          ipcRenderer
        } = window.require("electron");
        let tokenConfig = await getCloudConfig(this.state.currentDrive);
        fileInfoList = await ipcRenderer.invoke("picker-list", {
          ...tokenConfig,
          baseFolder: "",
          service: this.state.currentDrive,
          currentPath: folderPath,
          storagePath: getStorageLocation()
        });
      } else {
        let pickerUtil = await SyncService.getPickerUtil(this.state.currentDrive);
        fileInfoList = await pickerUtil.listFileInfos(folderPath);
      }
      for (const item of fileInfoList) {
        const fullPath = folderPath + "/" + item.name;
        item.path = fullPath; // Add path to item for reference

        if (item.type === "folder") {
          // It's a folder, recursively get files from it
          const subFiles = await this.getAllFilesInFolder(fullPath);
          allFiles = allFiles.concat(subFiles);
        } else {
          // It's a file, add to list
          allFiles.push(item);
        }
      }
    } catch (error) {
      toast.error("Error listing files in folder: " + (error instanceof Error ? error.message : String(error)));
      console.error("Error listing files in folder:", error);
      throw error;
    }
    return allFiles;
  };
  // 新增Google Picker处理方法
  handleGooglePicker = async () => {
    try {
      if (isElectron) {
        toast.loading(this.props.t("Please select the books in the Google Drive Picker"), {
          id: "google-picker"
        });
      }
      let pickerUtil: any = await SyncService.getPickerUtil("google");
      this.googlePickerUtil = new GooglePickerUtil({
        accessToken: pickerUtil.remote.config.access_token,
        apiKey: "",
        appId: "1051055003225"
      });
      toast.dismiss("google-picker");
      if (isElectron) {
        openExternalUrl("https://dl.koodoreader.com/websites/google-picker.html?access_token=" + pickerUtil.remote.config.access_token);
        const {
          ipcRenderer
        } = window.require("electron");
        ipcRenderer.once("picker-finished", async (event: any, config: any) => {
          if (config && config.action === "picked" && config.docs) {
            for (const file of config.docs) {
              await this.handleImportGoogleFile(file);
            }
          }
        });
      } else {
        await this.googlePickerUtil.createPicker(this.handlePickerCallback);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
      console.error("Error creating Google Picker:", error);
      toast.error(this.props.t("Failed to open Google Picker"));
    }
  };

  // Google Picker回调处理
  handlePickerCallback = async (data: any) => {
    if (data.action === window.google.picker.Action.PICKED) {
      const files = data.docs;
      for (const file of files) {
        await this.handleImportGoogleFile(file);
      }
    }
  };

  // 处理Google文件导入
  handleImportGoogleFile = async (googleFile: any) => {
    try {
      // 检查文件格式
      const fileExtension = "." + googleFile.name.split(".").pop()?.toLowerCase();
      if (!supportedFormats.includes(fileExtension)) {
        toast.error(this.props.t("Unsupported file format") + ": " + fileExtension);
        return;
      }
      toast.loading(this.props.t("Downloading") + ": " + googleFile.name, {
        id: "google-download-" + googleFile.id
      });

      // 下载文件
      const arrayBuffer = await this.googlePickerUtil.downloadFile(googleFile.id);
      const blob = new Blob([arrayBuffer]);
      const file = new File([blob], googleFile.name);
      toast.dismiss("google-download-" + googleFile.id);
      await this.props.importBookFunc(file);
    } catch (error) {
      toast.error("Error importing Google file: " + (error instanceof Error ? error.message : String(error)), {
        id: "google-download-" + googleFile.id
      });
      console.error("Error importing Google file:", error);
      toast.error(this.props.t("Failed to import") + ": " + googleFile.name);
    }
  };
  selectDrive = async (value: string) => {
    const item = driveList.find(item => item.value === value);
    if (!item) return;
    if (item.isPro && !this.props.isAuthed) throw new Error(this.props.t("Please upgrade to Pro to use this feature"));
    if (!this.props.dataSourceList.includes(value)) {
      this.props.handleSetting(true);
      this.props.handleSettingMode("sync");
      this.props.handleSettingDrive(value);
      if (["dropbox", "yandex", "yiyiwu", "dubox", "google", "boxnet", "pcloud", "adrive", "microsoft_exp", "microsoft"].includes(value)) {
        openInBrowser(new SyncUtil(value, {}).getAuthUrl(getServerRegion() === "china" && ["microsoft", "microsoft_exp", "dubox", "yiyiwu", "adrive"].includes(value) ? KookitConfig.ThirdpartyConfig.cnCallbackUrl : KookitConfig.ThirdpartyConfig.callbackUrl));
      }
      throw new Error("请先完成此数据源的授权与配置，再重试导入。");
    }
    if (value === "google") {
      await this.handleGooglePicker();
      return;
    }
    this.setState({
      currentDrive: value,
      currentPath: "",
      selectedFileList: [],
      currentFileList: []
    });
    await this.listFolder(value, "");
  };
  render() {
    return <CloudImportPanel drive={this.state.currentDrive} path={this.state.currentPath} sources={driveList.filter(item => !item.scoped && item.support.includes(isElectron ? "desktop" : "browser")).map(item => ({
      value: item.value,
      label: this.props.t(item.label) + (item.isPro ? " (Pro)" : "")
    }))} files={this.state.currentFileList.map(item => ({
      ...item,
      path: this.state.currentPath + "/" + item.name
    }))} selected={this.state.selectedFileList} loading={this.state.isWaitList} onRetry={() => this.listFolder(this.state.currentDrive, this.state.currentPath)} onClose={this.handleClose} onSource={this.selectDrive} onOpen={this.handleClickItem} onFolder={item => this.listAllFilesRecursively(item.name)} onToggle={item => this.setState(state => ({
      selectedFileList: state.selectedFileList.some(file => file.path === item.path) ? state.selectedFileList.filter(file => file.path !== item.path) : [...state.selectedFileList, item]
    }))} onBack={async () => {
      if (!this.state.currentPath) {
        this.setState({
          currentDrive: "",
          currentFileList: [],
          selectedFileList: []
        });
        return;
      }
      const parent = this.state.currentPath.split("/").slice(0, -1).join("/");
      this.setState({
        currentPath: parent
      });
      await this.listFolder(this.state.currentDrive, parent);
    }} onImport={async () => {
      for (const file of [...this.state.selectedFileList]) {
        await this.handleImportBook(file);
        this.setState(state => ({
          selectedFileList: state.selectedFileList.filter(item => item.path !== file.path)
        }));
      }
    }} />;
  }
}
export default ImportDialog;
